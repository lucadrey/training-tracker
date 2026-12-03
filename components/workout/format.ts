import { formatDuration } from "@/lib/calc";
import type { Measure } from "@/lib/types";
import { formatNumber } from "@/lib/labels";

interface SetLike {
  reps: number | null;
  weight_kg: number | null;
  duration_s: number | null;
  distance_m: number | null;
  rpe?: number | null;
}

/** Short human text of a set, e.g. "5 × 100 kg", "8 × +20 kg", "0:45". */
export function formatSet(measure: Measure, s: SetLike): string {
  let out: string;
  switch (measure) {
    case "weight_reps":
      out = `${s.reps ?? "–"} × ${formatNumber(s.weight_kg, 2)} kg`;
      break;
    case "bodyweight_plus_weight":
      out = s.weight_kg ? `${s.reps ?? "–"} × +${formatNumber(s.weight_kg, 2)} kg` : `${s.reps ?? "–"} × KG`;
      break;
    case "reps_only":
      out = `${s.reps ?? "–"} Wdh.`;
      break;
    case "time":
      out = formatDuration(s.duration_s);
      break;
    case "distance":
      out = `${formatNumber(s.distance_m, 0)} m`;
      break;
  }
  if (s.rpe != null) out += ` @${formatNumber(s.rpe, 1)}`;
  return out;
}
