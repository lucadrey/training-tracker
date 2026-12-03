-- Per-workout changes to the plan day ("only today"): skipped exercises,
-- set counts, swapped exercises. See lib/calc/planOverrides.ts.
alter table workouts add column plan_overrides jsonb not null default '{}'::jsonb;
