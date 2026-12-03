import type { Measure } from "./e1rm";
import { sessionMetric, type SessionSummary } from "./progress";
import { addDays } from "./week";
import { weeklyVolume, type VolumeSetInput } from "./weeklyVolume";

export type AnalysisMetric = "main" | "max_weight" | "tonnage" | "total_reps";

/**
 * Value of one session for a chart metric.
 * "main" = e1RM for loaded lifts, max reps / time / distance otherwise.
 */
export function sessionValue(measure: Measure, s: SessionSummary, metric: AnalysisMetric): number | null {
  switch (metric) {
    case "main":
      return sessionMetric(measure, s);
    case "max_weight": {
      const w = s.sets.map((x) => x.weight_kg).filter((x): x is number => x != null);
      return w.length ? Math.max(...w) : null;
    }
    case "tonnage":
      return s.tonnage > 0 ? s.tonnage : null;
    case "total_reps":
      return s.totalReps > 0 ? s.totalReps : null;
  }
}

export interface Point {
  date: string;
  value: number;
}

export interface Trend {
  current: number;
  best: number;
  /** value at (or last before) `today − windowDays`; first value if nothing is older */
  baseline: number;
  change: number;
  /** relative change in %, null if baseline is 0 */
  changePct: number | null;
}

/** Change of a metric over the last `windowDays` (default 4 weeks). Points sorted by date. */
export function trend(points: Point[], today: string, windowDays = 28): Trend | null {
  if (!points.length) return null;
  const cutoff = addDays(today, -windowDays);
  const older = points.filter((p) => p.date <= cutoff);
  const baseline = (older.length ? older[older.length - 1] : points[0]).value;
  const current = points[points.length - 1].value;
  const change = Math.round((current - baseline) * 10) / 10;
  return {
    current,
    best: Math.max(...points.map((p) => p.value)),
    baseline,
    change,
    changePct: baseline !== 0 ? Math.round((change / baseline) * 1000) / 10 : null,
  };
}

/** Sessions that beat every earlier value (the first session is not a PR). */
export function personalRecords(points: Point[]): (Point & { previous: number })[] {
  const out: (Point & { previous: number })[] = [];
  let best = -Infinity;
  points.forEach((p, i) => {
    if (i > 0 && p.value > best) out.push({ ...p, previous: best });
    best = Math.max(best, p.value);
  });
  return out;
}

/** True if the last `n` sessions brought no new best compared to everything before them. */
export function isPlateau(points: Point[], n = 4): boolean {
  if (points.length <= n) return false;
  const before = Math.max(...points.slice(0, -n).map((p) => p.value));
  return points.slice(-n).every((p) => p.value <= before);
}

/** Sets per category per week as chart rows: [{ week, push: 9, pull: 6, … }]. */
export function weeklyCategoryRows(
  sets: VolumeSetInput[],
  weeks: string[],
  categories: string[],
): Record<string, string | number>[] {
  const vol = weeklyVolume(sets);
  return weeks.map((week) => {
    const row: Record<string, string | number> = { week };
    for (const c of categories) row[c] = vol[week]?.[c] ?? 0;
    return row;
  });
}
