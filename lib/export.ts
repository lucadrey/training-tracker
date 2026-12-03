export const EXPORT_TABLES = ["workouts", "sets", "runs", "exercises", "user_settings"] as const;
export type ExportTable = (typeof EXPORT_TABLES)[number];
