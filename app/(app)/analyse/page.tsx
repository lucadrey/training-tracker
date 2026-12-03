import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { getExercises, getSettings } from "@/lib/queries";
import { getActivePlan } from "@/lib/plan/store";
import { AnalysisView, type AnalysisSet } from "@/components/AnalysisView";
import { num } from "@/lib/labels";

export const dynamic = "force-dynamic";

export default async function AnalysePage() {
  const { supabase } = await requireUser();

  const [exercises, settings, plan, setsRes, workoutsRes] = await Promise.all([
    getExercises(supabase, true),
    getSettings(supabase),
    getActivePlan(supabase),
    supabase
      .from("sets")
      .select("workout_id, exercise_id, set_index, reps, weight_kg, duration_s, distance_m, set_type, workouts!inner(date)")
      .limit(10000),
    supabase.from("workouts").select("date, type").eq("type", "strength").limit(5000),
  ]);

  const sets: AnalysisSet[] = (setsRes.data ?? [])
    .filter((r) => r.set_type !== "warmup")
    .map((r) => ({
      workout_id: r.workout_id as string,
      exercise_id: r.exercise_id as string,
      date: (r.workouts as unknown as { date: string }).date,
      set_index: r.set_index as number,
      reps: num(r.reps),
      weight_kg: num(r.weight_kg),
      duration_s: num(r.duration_s),
      distance_m: num(r.distance_m),
    }));

  // plan exercises first (in plan order), then everything else that has data
  const planOrder: string[] = [];
  for (const d of plan?.plan.days ?? [])
    for (const e of d.exercises) if (e.exerciseId && !planOrder.includes(e.exerciseId)) planOrder.push(e.exerciseId);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between">
        <h1 className="h1">Analyse</h1>
        <Link href="/exercises" className="text-sm text-accent">
          Übungen verwalten
        </Link>
      </div>
      <AnalysisView
        exercises={exercises}
        sets={sets}
        planExerciseIds={planOrder}
        strengthDates={(workoutsRes.data ?? []).map((w) => w.date as string)}
        bodyWeightKg={settings?.body_weight_kg ?? null}
      />
    </div>
  );
}
