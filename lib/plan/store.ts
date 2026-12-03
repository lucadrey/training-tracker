import type { SupabaseClient } from "@supabase/supabase-js";
import type { Plan, PlanMode } from "./types";
import { UPPER_AB } from "./upperAB";
import { measureFor, reentryPhase, type LastSession } from "@/lib/calc";
import { getLastSessionSets } from "@/lib/queries";
import type { Exercise } from "@/lib/types";

export interface PlanRow {
  id: string;
  name: string;
  plan: Plan;
}

export async function getActivePlan(supabase: SupabaseClient): Promise<PlanRow | null> {
  const { data } = await supabase.from("training_plans").select("id, name, plan").eq("active", true).maybeSingle();
  return (data as PlanRow | null) ?? null;
}

/** Active plan; creates the default Upper A/B plan on first use. */
export async function ensureActivePlan(supabase: SupabaseClient): Promise<PlanRow | null> {
  const existing = await getActivePlan(supabase);
  if (existing) return existing;
  const { data, error } = await supabase
    .from("training_plans")
    .insert({ name: UPPER_AB.name ?? "Trainingsplan", plan: UPPER_AB, active: true })
    .select("id, name, plan")
    .single();
  if (error) {
    // created concurrently (unique active index) → read again
    return getActivePlan(supabase);
  }
  return data as PlanRow;
}

export async function savePlan(supabase: SupabaseClient, id: string, plan: Plan) {
  return supabase.from("training_plans").update({ plan, name: plan.name ?? "Trainingsplan" }).eq("id", id);
}

/**
 * Makes sure every exercise of the plan day exists in `exercises` and stores
 * the link (exerciseId) in the plan. Matches by name if not linked yet.
 */
export async function linkDayExercises(supabase: SupabaseClient, row: PlanRow, dayId: string): Promise<Plan> {
  const plan: Plan = structuredClone(row.plan);
  const day = plan.days.find((d) => d.id === dayId);
  if (!day) throw new Error("Trainingstag nicht gefunden");

  const { data } = await supabase.from("exercises").select("id, name, category, measure, archived");
  const all = (data ?? []) as Exercise[];
  let changed = false;

  for (const ex of day.exercises) {
    if (ex.exerciseId && all.some((e) => e.id === ex.exerciseId)) continue;
    let match = all.find((e) => e.name.trim().toLowerCase() === ex.name.trim().toLowerCase());
    if (!match) {
      const { data: created, error } = await supabase
        .from("exercises")
        .insert({ name: ex.name.trim(), category: ex.appCategory ?? "other", measure: measureFor(ex) })
        .select("id, name, category, measure, archived")
        .single();
      if (error || !created) throw new Error(error?.message ?? "Übung konnte nicht angelegt werden");
      match = created as Exercise;
      all.push(match);
    } else if (match.archived) {
      await supabase.from("exercises").update({ archived: false }).eq("id", match.id);
    }
    // same exercise in other days (e.g. Seitheben) shares the link
    for (const d of plan.days)
      for (const e of d.exercises) if (e.name.trim().toLowerCase() === ex.name.trim().toLowerCase()) e.exerciseId = match.id;
    changed = true;
  }

  if (changed) await savePlan(supabase, row.id, plan);
  return plan;
}

/** Creates a workout for a plan day and returns its id. */
export async function startPlanWorkout(
  supabase: SupabaseClient,
  row: PlanRow,
  dayId: string,
  date: string,
  mode: PlanMode = "normal",
): Promise<string> {
  await linkDayExercises(supabase, row, dayId);
  const { data, error } = await supabase
    .from("workouts")
    .insert({ type: "strength", date, plan_id: row.id, plan_day_id: dayId, plan_mode: mode })
    .select("id")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Workout konnte nicht angelegt werden");
  return data.id;
}

/** Previous session of an exercise in the shape the target calculation needs. */
export async function getLastPlanSession(
  supabase: SupabaseClient,
  plan: Plan,
  exerciseId: string,
  excludeWorkoutId: string,
): Promise<LastSession | null> {
  const last = await getLastSessionSets(supabase, exerciseId, excludeWorkoutId);
  if (!last) return null;
  const mode = last.mode ?? null;
  const loadPct = mode ? (reentryPhase(plan, mode)?.loadPct ?? 100) : 100;
  return {
    mode,
    loadPct,
    sets: last.sets
      .filter((s) => s.set_type !== "warmup")
      // sessions logged without a plan: treat every set as a working set
      .map((s) => ({ set_type: s.set_type ?? "working", reps: s.reps, weight_kg: s.weight_kg })),
  };
}
