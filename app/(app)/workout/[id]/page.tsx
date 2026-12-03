import { notFound } from "next/navigation";
import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { SET_COLUMNS, getExercises, getRecentExerciseIds, getSettings, normalizeRun, normalizeSet } from "@/lib/queries";
import { WORKOUT_TYPE_ICON, WORKOUT_TYPE_LABEL, formatDateDe, num } from "@/lib/labels";
import { StrengthLogger } from "@/components/workout/StrengthLogger";
import { RunForm } from "@/components/workout/RunForm";
import { WorkoutMeta } from "@/components/workout/WorkoutMeta";
import type { Workout } from "@/lib/types";
import { PlanLogger, type PlanItem } from "@/components/workout/PlanLogger";
import { getLastPlanSession } from "@/lib/plan/store";
import { applyDayOverrides, restRange, targetsForExercise, type DayOverrides } from "@/lib/calc";
import type { Plan, PlanMode } from "@/lib/plan/types";

export const dynamic = "force-dynamic";

export default async function WorkoutPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireUser();

  const { data: w } = await supabase.from("workouts").select("*").eq("id", id).maybeSingle();
  if (!w) notFound();
  const workout: Workout = { ...w, rpe: num(w.rpe) };

  const [settings, setsRes, runRes, exercises, recentIds] = await Promise.all([
    getSettings(supabase),
    supabase.from("sets").select(SET_COLUMNS).eq("workout_id", id).order("created_at"),
    supabase.from("runs").select("*").eq("workout_id", id).maybeSingle(),
    getExercises(supabase, true),
    getRecentExerciseIds(supabase),
  ]);

  const sets = (setsRes.data ?? []).map(normalizeSet);
  const run = runRes.data ? normalizeRun(runRes.data) : null;

  // --- plan workout: targets per exercise
  let planView: {
    dayName: string;
    warmup: string[];
    items: PlanItem[];
    modes: PlanMode[];
    overrides: DayOverrides;
    planId: string;
    dayId: string;
  } | null = null;
  if (workout.type !== "run" && workout.plan_id && workout.plan_day_id) {
    const { data: planRow } = await supabase.from("training_plans").select("plan").eq("id", workout.plan_id).maybeSingle();
    const plan = planRow?.plan as Plan | undefined;
    const day = plan?.days.find((d) => d.id === workout.plan_day_id);
    if (plan && day) {
      const mode = workout.plan_mode ?? "normal";
      const overrides = (w.plan_overrides ?? {}) as DayOverrides;
      const linked = applyDayOverrides(day.exercises, overrides)
        .map((x) => ({ ...x, pe: x.ex, ex: exercises.find((e) => e.id === x.ex.exerciseId) }))
        .filter((x): x is typeof x & { ex: (typeof exercises)[number] } => !!x.ex)
        .sort((a, b) => a.pe.order - b.pe.order);
      const items = await Promise.all(
        linked.map(async ({ pe, ex, skipped, swapped }): Promise<PlanItem> => {
          const last = await getLastPlanSession(supabase, plan, ex.id, id);
          return {
            key: pe.id,
            exercise: ex,
            superset: pe.superset,
            category: pe.category,
            loadType: pe.loadType,
            perSide: !!pe.perSide,
            optional: !!pe.optional,
            note: pe.note ?? null,
            rest: restRange(pe),
            warmupSets: pe.warmupSets ?? [],
            planSets: pe.sets,
            targets: targetsForExercise(pe, plan, mode, last),
            skipped,
            swapped,
            originalName: day.exercises.find((o) => o.id === pe.id)?.name ?? pe.name,
          };
        }),
      );
      const modes: PlanMode[] = ["normal", "deload", ...(plan.reentryPhases ?? []).map((p) => `reentry_${p.week}` as PlanMode)];
      planView = { dayName: day.name, warmup: day.warmup ?? [], items, modes, overrides, planId: workout.plan_id, dayId: day.id };
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <span className="text-3xl">{WORKOUT_TYPE_ICON[workout.type]}</span>
        <div>
          <h1 className="h1">{planView?.dayName ?? WORKOUT_TYPE_LABEL[workout.type]}</h1>
          <p className="text-sm text-muted">
            {formatDateDe(workout.date, { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}
          </p>
        </div>
      </div>

      {workout.type === "run" ? (
        <RunForm workoutId={id} initial={run} hrMax={settings?.hr_max ?? null} />
      ) : planView ? (
        <PlanLogger
          workoutId={id}
          dayName={planView.dayName}
          mode={workout.plan_mode ?? "normal"}
          modes={planView.modes}
          overrides={planView.overrides}
          planId={planView.planId}
          dayId={planView.dayId}
          warmup={planView.warmup}
          items={planView.items}
          initialSets={sets}
          allExercises={exercises}
          recentIds={recentIds}
          bodyWeightKg={settings?.body_weight_kg ?? null}
        />
      ) : (
        <StrengthLogger
          workoutId={id}
          initialSets={sets}
          // archived exercises stay visible in old workouts, but not in the picker
          exercises={exercises.filter((e) => !e.archived || sets.some((s) => s.exercise_id === e.id))}
          recentIds={recentIds}
          bodyWeightKg={settings?.body_weight_kg ?? null}
        />
      )}

      <WorkoutMeta workout={workout} />

      <Link href="/" className="btn-secondary">
        Fertig
      </Link>
    </div>
  );
}
