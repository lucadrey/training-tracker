import type { ExerciseCategory, Measure, RunType, WorkoutType } from "@/lib/types";

export const WORKOUT_TYPE_LABEL: Record<WorkoutType, string> = {
  strength: "Kraft",
  run: "Lauf",
  plyo: "Plyo",
  other: "Sonstiges",
};

export const WORKOUT_TYPE_ICON: Record<WorkoutType, string> = {
  strength: "🏋️",
  run: "🏃",
  plyo: "⚡",
  other: "✳️",
};

export const RUN_TYPE_LABEL: Record<RunType, string> = {
  easy: "Locker",
  long: "Lang",
  interval_4x4: "4×4",
  tempo: "Tempo",
  race: "Wettkampf",
  other: "Sonstiges",
};

export const CATEGORY_LABEL: Record<ExerciseCategory, string> = {
  push: "Push",
  pull: "Pull",
  legs: "Beine",
  core: "Core",
  plyo: "Plyo",
  isolation: "Isolation",
  other: "Sonstiges",
};

export const MEASURE_LABEL: Record<Measure, string> = {
  weight_reps: "Gewicht × Wdh.",
  bodyweight_plus_weight: "Körpergewicht + Zusatz",
  reps_only: "Nur Wdh.",
  time: "Zeit",
  distance: "Distanz",
};

/** Numbers come back from Postgres numeric columns as strings sometimes. */
export function num(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export function formatKg(n: number | null): string {
  if (n == null) return "–";
  return `${n.toLocaleString("de-DE", { maximumFractionDigits: 2 })} kg`;
}

export function formatDateDe(date: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "2-digit", month: "2-digit" }): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("de-DE", opts);
}

export function formatNumber(n: number | null, digits = 1): string {
  if (n == null) return "–";
  return n.toLocaleString("de-DE", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

export const PLAN_MODE_LABEL: Record<import("@/lib/plan/types").PlanMode, string> = {
  normal: "Normal",
  deload: "Deload",
  reentry_1: "Wiedereinstieg W1",
  reentry_2: "Wiedereinstieg W2",
  reentry_3: "Wiedereinstieg W3",
};

export const SET_TYPE_LABEL: Record<string, string> = {
  warmup: "Aufwärmen",
  top: "Top-Satz",
  backoff: "Back-off",
  working: "Arbeitssatz",
};

export const TECHNIQUE_LABEL: Record<string, string> = {
  rest_pause: "Rest-Pause",
  drop_set: "Drop-Set",
  myo_reps: "Myo-Reps",
  mechanical_drop: "Mechanischer Drop",
  "21s": "21er",
};

export const DROP_SEQUENCE_LABEL: Record<string, string> = {
  cable: "Kabel",
  dumbbell: "Kurzhantel",
  partials: "Teilwiederholungen",
};

export const PLAN_CATEGORY_LABEL: Record<string, string> = {
  compound: "Grundübung",
  machine: "Maschine / Kabel",
  isolation: "Isolation",
};

export const LOAD_TYPE_LABEL: Record<string, string> = {
  added: "Zusatzgewicht (KG + kg)",
  absolute: "Gewicht",
  bodyweight_or_absolute: "Körpergewicht oder Maschine",
  bodyweight: "Nur Körpergewicht",
};

/** "Drop-Set (−30 %)", "Myo-Reps (3×5)", "Mechanischer Drop: Kabel → Kurzhantel → …" */
export function techniqueText(
  technique: string | null,
  details?: { dropPct?: number; myoRounds?: number; myoReps?: number; dropSequence?: string[] },
): string | null {
  if (!technique) return null;
  let t = TECHNIQUE_LABEL[technique] ?? technique;
  if (technique === "drop_set" && details?.dropPct) t += ` (−${details.dropPct} %)`;
  if (technique === "myo_reps" && details?.myoRounds) t += ` (${details.myoRounds}×${details.myoReps ?? "?"})`;
  if (technique === "mechanical_drop" && details?.dropSequence?.length)
    t += `: ${details.dropSequence.map((d) => DROP_SEQUENCE_LABEL[d] ?? d).join(" → ")}`;
  return t;
}

export function formatRest(r: { min: number; max: number } | null): string | null {
  if (!r || r.max <= 0) return null;
  const f = (s: number) => (s >= 60 && s % 60 === 0 ? `${s / 60} min` : s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} min` : `${s} s`);
  return r.min === r.max ? f(r.min) : `${f(r.min)}–${f(r.max)}`;
}
