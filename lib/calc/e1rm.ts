export type Measure =
  | "weight_reps"
  | "bodyweight_plus_weight"
  | "reps_only"
  | "time"
  | "distance";

/** Epley is only reasonably accurate up to this many reps. */
export const E1RM_MAX_RELIABLE_REPS = 12;

export interface E1rmResult {
  value: number;
  /** false when reps > 12 – the estimate should be flagged in the UI */
  reliable: boolean;
}

/**
 * Estimated one-rep max (Epley): w × (1 + reps / 30).
 * Returns null for invalid input (no load, no reps).
 * A single rep returns the weight itself.
 */
export function e1rm(weight: number, reps: number): E1rmResult | null {
  if (!Number.isFinite(weight) || !Number.isFinite(reps)) return null;
  if (weight <= 0 || reps < 1) return null;
  const value = reps === 1 ? weight : weight * (1 + reps / 30);
  return { value: round1(value), reliable: reps <= E1RM_MAX_RELIABLE_REPS };
}

/**
 * Load used for e1RM. For bodyweight_plus_weight (pull-ups, dips) the
 * body weight is added to the extra weight; the UI keeps showing only the
 * extra weight.
 */
export function effectiveLoad(
  measure: Measure,
  weightKg: number | null | undefined,
  bodyWeightKg: number | null | undefined,
): number | null {
  const w = weightKg ?? 0;
  if (measure === "bodyweight_plus_weight") {
    if (bodyWeightKg == null || bodyWeightKg <= 0) return null;
    return bodyWeightKg + w;
  }
  if (measure === "weight_reps") return w > 0 ? w : null;
  return null;
}

/** e1RM of a set, taking the exercise's measure into account. */
export function setE1rm(
  measure: Measure,
  set: { reps: number | null; weight_kg: number | null },
  bodyWeightKg: number | null | undefined,
): E1rmResult | null {
  const load = effectiveLoad(measure, set.weight_kg, bodyWeightKg);
  if (load == null || set.reps == null) return null;
  return e1rm(load, set.reps);
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
