import { weekStart } from "./week";

export interface VolumeSetInput {
  /** workout date "YYYY-MM-DD" */
  date: string;
  category: string;
}

/**
 * Number of sets per category and week.
 * Result: { "2026-11-02": { push: 9, pull: 6 }, ... } keyed by Monday.
 */
export function weeklyVolume(
  sets: VolumeSetInput[],
): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  for (const s of sets) {
    const w = weekStart(s.date);
    const bucket = (out[w] ??= {});
    bucket[s.category] = (bucket[s.category] ?? 0) + 1;
  }
  return out;
}

/** Kilometres per week, keyed by Monday. */
export function weeklyDistance(
  runs: { date: string; distance_km: number }[],
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of runs) {
    const w = weekStart(r.date);
    out[w] = Math.round(((out[w] ?? 0) + r.distance_km) * 100) / 100;
  }
  return out;
}
