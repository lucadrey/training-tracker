import type {
  Plan,
  PlanDay,
  PlanExercise,
  PlanMode,
  PlanRules,
  PlanSetType,
  Range,
  ReentryPhase,
} from "@/lib/plan/types";
import type { Measure } from "./e1rm";
import { addDays, parseDate } from "./week";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Rounds to the nearest multiple of `step` (e.g. 2.5 kg plates). */
export function roundToStep(kg: number, step: number): number {
  if (!(step > 0)) return kg;
  return Math.round(Math.round(kg / step) * step * 100) / 100;
}

/** Weight step for an exercise: 2.5 kg for compound lifts, 1 kg otherwise. */
export function loadStep(ex: Pick<PlanExercise, "category">): number {
  return ex.category === "compound" ? 2.5 : 1;
}

/** Progression increment in kg for an exercise. */
export function incrementFor(ex: PlanExercise, rules: PlanRules): number {
  if (ex.progression?.incrementKg) return ex.progression.incrementKg;
  if (ex.category === "compound") return rules.progression?.incrementCompoundKg ?? 2.5;
  return rules.progression?.incrementIsolationKg?.max ?? 2;
}

/** Measure used when the plan exercise becomes an `exercises` row. */
export function measureFor(ex: PlanExercise): Measure {
  if (ex.measure) return ex.measure;
  if (ex.loadType === "absolute") return "weight_reps";
  return "bodyweight_plus_weight";
}

export function restRange(ex: PlanExercise): Range | null {
  if (ex.restSec == null) return null;
  if (typeof ex.restSec === "number") return { min: ex.restSec, max: ex.restSec };
  return ex.restSec;
}

export function reentryPhase(plan: Plan, mode: PlanMode): ReentryPhase | null {
  const m = /^reentry_(\d)$/.exec(mode);
  if (!m) return null;
  return plan.reentryPhases?.find((p) => p.week === Number(m[1])) ?? null;
}

// ---------------------------------------------------------------------------
// Targets for a session
// ---------------------------------------------------------------------------

/** One logged set of the previous session of this exercise. */
export interface HistorySet {
  set_type: PlanSetType | "warmup" | null;
  reps: number | null;
  weight_kg: number | null;
}

export interface LastSession {
  mode: PlanMode | null;
  /** load % that was applied in that session (reentry), 100 otherwise */
  loadPct: number;
  sets: HistorySet[];
}

export interface SetTarget {
  index: number;
  type: PlanSetType;
  reps: Range | null;
  amrap: boolean;
  /** suggested load in kg, null = no suggestion (user chooses) */
  load: number | null;
  technique: string | null;
  /** reps of the matching set last time (for AMRAP: "beat this") */
  lastReps: number | null;
  /** true if the load was increased because the progression target was hit */
  progressed: boolean;
}

export interface ExerciseTargets {
  sets: SetTarget[];
  /** RIR guideline for the top / working sets in this mode */
  rir: Range | null;
  /** may go to failure (only isolation / machine, never in deload / reentry wk1-2) */
  failureAllowed: boolean;
}

/**
 * Computes the target sets of one plan exercise for today.
 *
 * - Top set: last top load (normalised to 100 %), +increment when the top set
 *   reached the progression target reps; plan load if there is no history.
 * - Back-off: `loadPctOfTop` of the top set, otherwise the same absolute gap to
 *   the top set as in the plan (60 → 50 stays 10 kg below), otherwise last load.
 * - Working sets (double progression): +increment once every working set hit
 *   the top of the rep range, otherwise same load.
 * - Modes: reentry scales load / sets and strips techniques; deload strips
 *   techniques and failure.
 */
export function targetsForExercise(
  ex: PlanExercise,
  plan: Pick<Plan, "rules" | "reentryPhases">,
  mode: PlanMode,
  last: LastSession | null,
): ExerciseTargets {
  const rules = plan.rules ?? {};
  const step = loadStep(ex);
  const inc = incrementFor(ex, rules);
  const phase = reentryPhase(plan as Plan, mode);
  const pct = phase?.loadPct ?? 100;
  const canProgress = last != null && (last.mode == null || last.mode === "normal" || last.mode === "reentry_3");

  const lastOf = (type: PlanSetType) => (last?.sets ?? []).filter((s) => s.set_type === type);
  const normalise = (w: number) => (last && last.loadPct > 0 && last.loadPct !== 100 ? w / (last.loadPct / 100) : w);

  // --- top set
  const planTop = ex.sets.find((s) => s.type === "top");
  let topLoad: number | null = null;
  let topProgressed = false;
  if (planTop) {
    const lastTop = lastOf("top")[0];
    if (lastTop?.weight_kg != null) {
      topLoad = normalise(lastTop.weight_kg);
      const target = ex.progression?.targetReps ?? planTop.reps?.max;
      if (canProgress && target != null && (lastTop.reps ?? 0) >= target) {
        topLoad += inc;
        topProgressed = true;
      }
    } else {
      topLoad = planTop.load ?? null;
    }
  }

  // --- working sets (double progression on the whole group)
  const lastWorking = lastOf("working");
  const planWorking = ex.sets.filter((s) => s.type === "working");
  let workingLoad: number | null = null;
  let workingProgressed = false;
  if (planWorking.length) {
    const ref = lastWorking.find((s) => s.weight_kg != null);
    if (ref?.weight_kg != null) {
      workingLoad = normalise(ref.weight_kg);
      const max = planWorking[0].reps?.max;
      const allHit =
        max != null &&
        lastWorking.length >= planWorking.length &&
        lastWorking.every((s) => (s.reps ?? 0) >= max);
      if (canProgress && allHit) {
        workingLoad += inc;
        workingProgressed = true;
      }
    } else {
      workingLoad = planWorking[0].load ?? null;
    }
  }

  const typeIdx: Record<PlanSetType, number> = { top: 0, backoff: 0, working: 0 };
  let sets: SetTarget[] = ex.sets.map((s, index) => {
    const nth = typeIdx[s.type]++;
    const lastSame = lastOf(s.type)[nth] ?? null;
    let load: number | null;
    let progressed = false;

    if (s.type === "top") {
      load = topLoad;
      progressed = topProgressed;
    } else if (s.type === "backoff") {
      if (s.loadPctOfTop != null && topLoad != null) load = topLoad * (s.loadPctOfTop / 100);
      else if (planTop?.load != null && s.load != null && topLoad != null) load = topLoad - (planTop.load - s.load);
      else if (lastSame?.weight_kg != null) load = normalise(lastSame.weight_kg);
      else load = s.load ?? null;
      progressed = topProgressed;
    } else {
      load = workingLoad;
      progressed = workingProgressed;
    }

    if (load != null && load > 0) load = roundToStep((load * pct) / 100, step);
    if (load != null && load < 0) load = 0;

    return {
      index,
      type: s.type,
      reps: s.amrap ? null : (s.reps ?? null),
      amrap: !!s.amrap,
      load,
      technique: s.technique ?? null,
      lastReps: lastSame?.reps ?? null,
      progressed,
    };
  });

  // --- modes
  if (phase) {
    if (phase.setsFactor < 1) {
      const n = Math.max(1, Math.round(sets.length * phase.setsFactor));
      sets = sets.slice(0, n);
    }
    if (phase.techniques === false) sets = sets.map((s) => ({ ...s, technique: null }));
    if (phase.techniques === "last_set_only")
      sets = sets.map((s, i) => (i === sets.length - 1 ? s : { ...s, technique: null }));
  }
  if (mode === "deload" && (rules.deload?.noTechniques ?? true)) sets = sets.map((s) => ({ ...s, technique: null }));
  sets = sets.map((s, i) => ({ ...s, index: i }));

  const failureCategory = (rules.failureOnlyOn ?? ["isolation", "machine"]).includes(ex.category);
  const failureAllowed =
    failureCategory && mode !== "deload" && !(phase && phase.rir != null);

  let rir: Range | null = null;
  if (phase?.rir) rir = phase.rir;
  else if (mode === "deload") rir = { min: 2, max: 3 };
  else if (planTop && rules.topSetRir) rir = rules.topSetRir;

  return { sets, rir, failureAllowed };
}

// ---------------------------------------------------------------------------
// Scheduling
// ---------------------------------------------------------------------------

/** Next day of the rotation after the last trained plan day. */
export function nextPlanDay(days: Pick<PlanDay, "id">[], lastDayId: string | null): string | null {
  if (!days.length) return null;
  const i = lastDayId ? days.findIndex((d) => d.id === lastDayId) : -1;
  return days[(i + 1) % days.length].id;
}

export interface DeloadStatus {
  weeksSince: number | null;
  /** ≥ min weeks since the last deload (or the start of the plan) */
  due: boolean;
  /** ≥ max weeks */
  overdue: boolean;
}

/** How long since the last deload week, based on plan workouts. */
export function deloadStatus(
  workouts: { date: string; plan_mode: PlanMode | null }[],
  today: string,
  rules: PlanRules,
): DeloadStatus {
  if (!workouts.length) return { weeksSince: null, due: false, overdue: false };
  const sorted = [...workouts].sort((a, b) => a.date.localeCompare(b.date));
  const lastDeload = [...sorted].reverse().find((w) => w.plan_mode === "deload" || w.plan_mode === "reentry_1");
  // a deload week counts from its end: the next block starts the following Monday-ish
  const base = lastDeload ? addDays(lastDeload.date, 1) : sorted[0].date;
  const days = Math.floor((parseDate(today).getTime() - parseDate(base).getTime()) / 86_400_000);
  const weeksSince = Math.max(0, Math.floor(days / 7));
  const min = rules.deloadEveryWeeks?.min ?? 5;
  const max = rules.deloadEveryWeeks?.max ?? 6;
  return { weeksSince, due: weeksSince >= min, overdue: weeksSince >= max };
}

/**
 * Which exercise to show after a set was logged.
 * Supersets alternate (A3: press → row → press → row), otherwise the current
 * exercise continues until its sets are done, then the next unfinished one.
 */
export function nextExerciseId(
  exercises: { key: string; superset: string | null; target: number; done: number; optional?: boolean }[],
  currentKey: string,
): string | null {
  const cur = exercises.find((e) => e.key === currentKey);
  const unfinished = (e: (typeof exercises)[number]) => e.done < e.target;
  if (cur?.superset) {
    const group = exercises.filter((e) => e.superset === cur.superset);
    const i = group.findIndex((e) => e.key === cur.key);
    for (let k = 1; k <= group.length; k++) {
      const cand = group[(i + k) % group.length];
      if (unfinished(cand)) return cand.key;
    }
  } else if (cur && unfinished(cur)) {
    return cur.key;
  }
  const start = Math.max(0, exercises.findIndex((e) => e.key === currentKey));
  const ordered = [...exercises.slice(start), ...exercises.slice(0, start)];
  return (
    ordered.find((e) => unfinished(e) && !e.optional)?.key ??
    ordered.find((e) => unfinished(e))?.key ??
    null
  );
}

// ---------------------------------------------------------------------------
// Validation (pasted JSON)
// ---------------------------------------------------------------------------

const SET_TYPES = ["top", "backoff", "working"];
const CATEGORIES = ["compound", "machine", "isolation"];
const LOAD_TYPES = ["added", "absolute", "bodyweight_or_absolute", "bodyweight"];

/** Validates a plan (e.g. pasted JSON). Returns German error messages. */
export function validatePlan(input: unknown): { plan: Plan | null; errors: string[] } {
  const errors: string[] = [];
  const p = input as Plan;
  if (!p || typeof p !== "object") return { plan: null, errors: ["Kein gültiges JSON-Objekt."] };
  if (!Array.isArray(p.days) || p.days.length === 0) errors.push("„days“ fehlt oder ist leer.");
  const dayIds = new Set<string>();
  (Array.isArray(p.days) ? p.days : []).forEach((d, di) => {
    const where = `Tag ${di + 1}`;
    if (!d?.id) errors.push(`${where}: „id“ fehlt.`);
    else if (dayIds.has(d.id)) errors.push(`${where}: id „${d.id}“ doppelt.`);
    else dayIds.add(d.id);
    if (!d?.name) errors.push(`${where}: „name“ fehlt.`);
    if (!Array.isArray(d?.exercises)) {
      errors.push(`${where}: „exercises“ fehlt.`);
      return;
    }
    d.exercises.forEach((e, ei) => {
      const w = `${d.name ?? where}, Übung ${ei + 1}`;
      if (!e?.name?.trim()) errors.push(`${w}: „name“ fehlt.`);
      if (!CATEGORIES.includes(e?.category)) errors.push(`${w}: „category“ muss compound, machine oder isolation sein.`);
      if (!LOAD_TYPES.includes(e?.loadType)) errors.push(`${w}: „loadType“ unbekannt.`);
      if (!Array.isArray(e?.sets) || e.sets.length === 0) errors.push(`${w}: keine Sätze.`);
      else
        e.sets.forEach((s, si) => {
          if (!SET_TYPES.includes(s?.type)) errors.push(`${w}, Satz ${si + 1}: „type“ muss top, backoff oder working sein.`);
          if (!s?.amrap && s?.reps && !(s.reps.min > 0 && s.reps.max >= s.reps.min))
            errors.push(`${w}, Satz ${si + 1}: Wiederholungsbereich ungültig.`);
        });
    });
  });
  return { plan: errors.length ? null : { ...p, unit: "kg", rules: p.rules ?? {} }, errors };
}
