export interface SetValues {
  reps: number | null;
  weight_kg: number | null;
  duration_s: number | null;
  distance_m: number | null;
  rpe: number | null;
}

export const EMPTY_SET: SetValues = {
  reps: null,
  weight_kg: null,
  duration_s: null,
  distance_m: null,
  rpe: null,
};

/**
 * Values to pre-fill for the next set of an exercise.
 * 1. same set number from the last session of this exercise
 * 2. otherwise repeat the set just logged today
 * 3. otherwise the last set of the last session
 * RPE is never carried over – it is a per-set judgement.
 */
export function prefillNextSet(lastSession: SetValues[], today: SetValues[]): SetValues {
  const idx = today.length;
  const source = lastSession[idx] ?? today[idx - 1] ?? lastSession[lastSession.length - 1];
  if (!source) return { ...EMPTY_SET };
  return {
    reps: source.reps,
    weight_kg: source.weight_kg,
    duration_s: source.duration_s,
    distance_m: source.distance_m,
    rpe: null,
  };
}

/** Clamp + round a stepper value; null counts as 0. */
export function step(value: number | null, delta: number, min = 0): number {
  const next = (value ?? 0) + delta;
  return Math.max(min, Math.round(next * 100) / 100);
}
