import type { Plan, PlanExercise, PlanSet } from "@/lib/plan/types";

/** Changes for one workout only (stored on the workout, plan stays as is). */
export interface DayOverrides {
  /** plan exercise ids skipped today */
  skipped?: string[];
  /** plan exercise id → number of sets today */
  setCounts?: Record<string, number>;
  /** plan exercise id → replacement exercise today */
  swaps?: Record<string, { exerciseId: string; name: string }>;
}

/** Shorten or extend a set list. New sets copy the last one, without technique; a copied top set becomes a back-off. */
export function resizeSets(sets: PlanSet[], n: number): PlanSet[] {
  const count = Math.max(1, Math.round(n));
  if (count <= sets.length) return sets.slice(0, count);
  const last = sets[sets.length - 1];
  const extra: PlanSet = { ...last, type: last.type === "top" ? "backoff" : last.type, technique: null };
  if (extra.type === "backoff" && last.type === "top") {
    // keep the back-off rule of the plan if there is one
    const planBackoff = sets.find((s) => s.type === "backoff");
    if (planBackoff) Object.assign(extra, { ...planBackoff, technique: null });
  }
  return [...sets, ...Array.from({ length: count - sets.length }, () => ({ ...extra }))];
}

/** Applies today's overrides to the exercises of a plan day. */
export function applyDayOverrides(
  exercises: PlanExercise[],
  ov: DayOverrides | null | undefined,
): { ex: PlanExercise; skipped: boolean; swapped: boolean }[] {
  return exercises.map((orig) => {
    let ex: PlanExercise = { ...orig };
    const count = ov?.setCounts?.[orig.id];
    if (count != null) ex.sets = resizeSets(ex.sets, count);
    const swap = ov?.swaps?.[orig.id];
    if (swap) {
      ex = {
        ...ex,
        exerciseId: swap.exerciseId,
        name: swap.name,
        // plan start loads belong to the original exercise
        sets: ex.sets.map((s) => ({ ...s, load: s.load === 0 ? 0 : null })),
        warmupSets: undefined,
      };
    }
    return { ex, skipped: !!ov?.skipped?.includes(orig.id), swapped: !!swap };
  });
}

// --- permanent plan edits ---------------------------------------------------

function mapExercise(plan: Plan, dayId: string, exId: string, fn: (e: PlanExercise) => PlanExercise | null): Plan {
  return {
    ...plan,
    days: plan.days.map((d) =>
      d.id !== dayId
        ? d
        : {
            ...d,
            exercises: d.exercises
              .map((e) => (e.id === exId ? fn(e) : e))
              .filter((e): e is PlanExercise => e != null)
              .map((e, i) => ({ ...e, order: i + 1 })),
          },
    ),
  };
}

export function removePlanExercise(plan: Plan, dayId: string, exId: string): Plan {
  return mapExercise(plan, dayId, exId, () => null);
}

export function setPlanSetCount(plan: Plan, dayId: string, exId: string, n: number): Plan {
  return mapExercise(plan, dayId, exId, (e) => ({ ...e, sets: resizeSets(e.sets, n) }));
}

export function swapPlanExercise(plan: Plan, dayId: string, exId: string, swap: { exerciseId: string; name: string }): Plan {
  return mapExercise(plan, dayId, exId, (e) => ({
    ...e,
    exerciseId: swap.exerciseId,
    name: swap.name,
    sets: e.sets.map((s) => ({ ...s, load: s.load === 0 ? 0 : null })),
    warmupSets: undefined,
  }));
}
