import { setE1rm, type Measure } from "./e1rm";

export interface ProgressSetInput {
  workout_id: string;
  date: string;
  set_index: number;
  reps: number | null;
  weight_kg: number | null;
  duration_s: number | null;
  distance_m: number | null;
}

export interface SessionSummary {
  workout_id: string;
  date: string;
  sets: ProgressSetInput[];
  /** highest e1RM of the session (incl. body weight for bodyweight_plus_weight) */
  bestE1rm: number | null;
  /** false if the best e1RM came from a set with > 12 reps */
  bestE1rmReliable: boolean;
  /** set with highest e1RM (or most reps / longest / farthest for other measures) */
  bestSet: ProgressSetInput | null;
  totalReps: number;
  /** Σ reps × weight (extra weight only for bodyweight_plus_weight) */
  tonnage: number;
}

/**
 * Groups the sets of one exercise into sessions (one per workout), sorted by
 * date ascending, and computes best e1RM / best set per session.
 */
export function summarizeSessions(
  measure: Measure,
  sets: ProgressSetInput[],
  bodyWeightKg: number | null,
): SessionSummary[] {
  const byWorkout = new Map<string, ProgressSetInput[]>();
  for (const s of sets) {
    const list = byWorkout.get(s.workout_id) ?? [];
    list.push(s);
    byWorkout.set(s.workout_id, list);
  }

  const sessions: SessionSummary[] = [];
  for (const [workout_id, list] of byWorkout) {
    list.sort((a, b) => a.set_index - b.set_index);
    let bestE1rm: number | null = null;
    let bestE1rmReliable = true;
    let bestSet: ProgressSetInput | null = null;
    let bestScore = -Infinity;
    let totalReps = 0;
    let tonnage = 0;

    for (const s of list) {
      totalReps += s.reps ?? 0;
      tonnage += (s.reps ?? 0) * (s.weight_kg ?? 0);
      const est = setE1rm(measure, s, bodyWeightKg);
      if (est && (bestE1rm == null || est.value > bestE1rm)) {
        bestE1rm = est.value;
        bestE1rmReliable = est.reliable;
      }
      const score = setScore(measure, s, est?.value ?? null);
      if (score != null && score > bestScore) {
        bestScore = score;
        bestSet = s;
      }
    }

    sessions.push({
      workout_id,
      date: list[0].date,
      sets: list,
      bestE1rm,
      bestE1rmReliable,
      bestSet,
      totalReps,
      tonnage: Math.round(tonnage * 10) / 10,
    });
  }

  return sessions.sort((a, b) => a.date.localeCompare(b.date));
}

function setScore(measure: Measure, s: ProgressSetInput, e1: number | null): number | null {
  switch (measure) {
    case "weight_reps":
    case "bodyweight_plus_weight":
      // without body weight known, fall back to extra weight then reps
      return e1 ?? (s.reps != null ? (s.weight_kg ?? 0) * 1000 + s.reps : null);
    case "reps_only":
      return s.reps;
    case "time":
      return s.duration_s;
    case "distance":
      return s.distance_m;
  }
}

/** Main metric shown in the chart for a measure (e1RM for loaded lifts). */
export function sessionMetric(measure: Measure, s: SessionSummary): number | null {
  switch (measure) {
    case "weight_reps":
    case "bodyweight_plus_weight":
      return s.bestE1rm;
    case "reps_only":
      return s.bestSet?.reps ?? null;
    case "time":
      return s.bestSet?.duration_s ?? null;
    case "distance":
      return s.bestSet?.distance_m ?? null;
  }
}
