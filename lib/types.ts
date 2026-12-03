import type { Measure } from "@/lib/calc";
import type { PlanMode } from "@/lib/plan/types";

export type { Measure };
export type ExerciseCategory = "push" | "pull" | "legs" | "core" | "plyo" | "isolation" | "other";
export type WorkoutType = "strength" | "run" | "plyo" | "other";
export type RunType = "easy" | "long" | "interval_4x4" | "tempo" | "race" | "other";

export interface UserSettings {
  user_id: string;
  body_weight_kg: number | null;
  hr_max: number | null;
  hr_rest: number | null;
  goal_distance_km: number | null;
  goal_time_s: number | null;
  goal_date: string | null;
}

export interface Exercise {
  id: string;
  name: string;
  category: ExerciseCategory;
  measure: Measure;
  archived: boolean;
}

export interface Workout {
  id: string;
  date: string;
  type: WorkoutType;
  duration_min: number | null;
  rpe: number | null;
  notes: string | null;
  created_at: string;
  plan_id: string | null;
  plan_day_id: string | null;
  plan_mode: PlanMode | null;
  plan_overrides?: import("@/lib/calc").DayOverrides | null;
}

export interface WorkoutSet {
  id: string;
  workout_id: string;
  exercise_id: string;
  set_index: number;
  reps: number | null;
  weight_kg: number | null;
  duration_s: number | null;
  distance_m: number | null;
  rpe: number | null;
  set_type: "warmup" | "top" | "backoff" | "working" | null;
  technique: string | null;
}

export interface Run {
  workout_id: string;
  distance_km: number;
  duration_s: number;
  avg_hr: number | null;
  max_hr: number | null;
  run_type: RunType;
}
