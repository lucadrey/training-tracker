/**
 * Training plan format. Mirrors the JSON plan format ("upper_ab" etc.) so a
 * plan can be pasted in as JSON and edited in the app.
 */
import type { ExerciseCategory, Measure } from "@/lib/types";

export interface Range {
  min: number;
  max: number;
}

export type PlanSetType = "top" | "backoff" | "working";
export type PlanCategory = "compound" | "machine" | "isolation";
export type LoadType = "added" | "absolute" | "bodyweight_or_absolute" | "bodyweight";
export type PlanMode = "normal" | "deload" | "reentry_1" | "reentry_2" | "reentry_3";

export interface PlanSet {
  type: PlanSetType;
  /** rep range; omitted for AMRAP sets */
  reps?: Range | null;
  amrap?: boolean;
  /** starting load in kg (extra weight for loadType "added"); null = choose yourself */
  load?: number | null;
  /** back-off load as % of the top set (e.g. 85) */
  loadPctOfTop?: number;
  /** rest_pause | drop_set | myo_reps | mechanical_drop | 21s | … */
  technique?: string | null;
  dropPct?: number;
  myoRounds?: number;
  myoReps?: number;
  dropSequence?: string[];
}

export interface WarmupSet {
  reps: number;
  load: number | null;
}

export interface PlanExercise {
  id: string;
  name: string;
  order: number;
  /** exercises with the same superset label are alternated */
  superset: string | null;
  category: PlanCategory;
  loadType: LoadType;
  restSec?: number | Range;
  perSide?: boolean;
  optional?: boolean;
  warmupSets?: WarmupSet[];
  sets: PlanSet[];
  progression?: { trigger: "top_set_reps"; targetReps: number; incrementKg: number };
  /** app-only: links the plan exercise to a row in `exercises` */
  exerciseId?: string;
  /** app-only: overrides for the exercise row (category for weekly volume, measure) */
  appCategory?: ExerciseCategory;
  measure?: Measure;
  note?: string;
}

export interface PlanDay {
  id: string;
  name: string;
  durationMin?: number;
  warmup?: string[];
  exercises: PlanExercise[];
}

export interface ReentryPhase {
  week: number;
  loadPct: number;
  setsFactor: number;
  rir: Range | null;
  techniques: boolean | "last_set_only";
}

export interface PlanRules {
  topSetRir?: Range;
  failureOnlyOn?: PlanCategory[];
  progression?: {
    type: "double";
    incrementCompoundKg: number;
    incrementIsolationKg: Range;
  };
  deloadEveryWeeks?: Range;
  deload?: { noFailure: boolean; noTechniques: boolean };
}

export interface Plan {
  program: string;
  version: number;
  unit: "kg";
  name?: string;
  rules: PlanRules;
  reentryPhases?: ReentryPhase[];
  days: PlanDay[];
}
