import type { SupabaseClient } from "@supabase/supabase-js";
import type { Exercise, Run, UserSettings, Workout, WorkoutSet } from "@/lib/types";
import { num } from "@/lib/labels";
import type { PlanMode } from "@/lib/plan/types";

export const SET_COLUMNS =
  "id, workout_id, exercise_id, set_index, reps, weight_kg, duration_s, distance_m, rpe, set_type, technique";

export function normalizeSet(s: Record<string, unknown>): WorkoutSet {
  return {
    id: s.id as string,
    workout_id: s.workout_id as string,
    exercise_id: s.exercise_id as string,
    set_index: s.set_index as number,
    reps: num(s.reps),
    weight_kg: num(s.weight_kg),
    duration_s: num(s.duration_s),
    distance_m: num(s.distance_m),
    rpe: num(s.rpe),
    set_type: (s.set_type as WorkoutSet["set_type"]) ?? null,
    technique: (s.technique as string | null) ?? null,
  };
}

export function normalizeRun(r: Record<string, unknown>): Run {
  return {
    workout_id: r.workout_id as string,
    distance_km: num(r.distance_km) ?? 0,
    duration_s: num(r.duration_s) ?? 0,
    avg_hr: num(r.avg_hr),
    max_hr: num(r.max_hr),
    run_type: r.run_type as Run["run_type"],
  };
}

export async function getSettings(supabase: SupabaseClient): Promise<UserSettings | null> {
  const { data } = await supabase.from("user_settings").select("*").maybeSingle();
  if (!data) return null;
  return {
    ...data,
    body_weight_kg: num(data.body_weight_kg),
    goal_distance_km: num(data.goal_distance_km),
  } as UserSettings;
}

export async function getExercises(supabase: SupabaseClient, includeArchived = false): Promise<Exercise[]> {
  let q = supabase.from("exercises").select("id, name, category, measure, archived").order("name");
  if (!includeArchived) q = q.eq("archived", false);
  const { data } = await q;
  return (data ?? []) as Exercise[];
}

/** Exercise ids ordered by most recent use. */
export async function getRecentExerciseIds(supabase: SupabaseClient, limit = 8): Promise<string[]> {
  const { data } = await supabase
    .from("sets")
    .select("exercise_id, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  const ids: string[] = [];
  for (const row of data ?? []) {
    if (!ids.includes(row.exercise_id)) ids.push(row.exercise_id);
    if (ids.length >= limit) break;
  }
  return ids;
}

/**
 * Sets of the most recent *other* workout that contains this exercise
 * (used to pre-fill today's sets).
 */
export async function getLastSessionSets(
  supabase: SupabaseClient,
  exerciseId: string,
  excludeWorkoutId: string,
): Promise<{ date: string; mode: PlanMode | null; sets: WorkoutSet[] } | null> {
  const { data } = await supabase
    .from("sets")
    .select(`${SET_COLUMNS}, workouts!inner(date, created_at, plan_mode)`)
    .eq("exercise_id", exerciseId)
    .neq("workout_id", excludeWorkoutId);
  if (!data?.length) return null;

  type Row = Record<string, unknown> & {
    workouts: { date: string; created_at: string; plan_mode: PlanMode | null };
  };
  const rows = data as unknown as Row[];
  rows.sort((a, b) =>
    a.workouts.date === b.workouts.date
      ? b.workouts.created_at.localeCompare(a.workouts.created_at)
      : b.workouts.date.localeCompare(a.workouts.date),
  );
  const latest = rows[0].workout_id as string;
  const sets = rows
    .filter((r) => r.workout_id === latest)
    .map(normalizeSet)
    .sort((a, b) => a.set_index - b.set_index);
  return { date: rows[0].workouts.date, mode: rows[0].workouts.plan_mode, sets };
}

export interface WorkoutListItem extends Workout {
  run: Run | null;
  setCount: number;
  exerciseNames: string[];
}

export async function getWorkoutList(
  supabase: SupabaseClient,
  opts: { limit?: number; from?: string } = {},
): Promise<WorkoutListItem[]> {
  let q = supabase
    .from("workouts")
    .select("*, runs(*), sets(id, exercise_id, exercises(name))")
    .order("date", { ascending: false })
    .order("created_at", { ascending: false });
  if (opts.from) q = q.gte("date", opts.from);
  if (opts.limit) q = q.limit(opts.limit);
  const { data } = await q;

  return (data ?? []).map((w) => {
    const run = Array.isArray(w.runs) ? w.runs[0] : w.runs;
    const sets = (w.sets ?? []) as { exercise_id: string; exercises: { name: string } | null }[];
    const names: string[] = [];
    for (const s of sets) {
      const n = s.exercises?.name;
      if (n && !names.includes(n)) names.push(n);
    }
    return {
      id: w.id,
      date: w.date,
      type: w.type,
      duration_min: w.duration_min,
      rpe: num(w.rpe),
      notes: w.notes,
      created_at: w.created_at,
      plan_id: w.plan_id ?? null,
      plan_day_id: w.plan_day_id ?? null,
      plan_mode: w.plan_mode ?? null,
      run: run ? normalizeRun(run) : null,
      setCount: sets.length,
      exerciseNames: names,
    };
  });
}
