-- Training & Health Tracker – initial schema (Phase 1, prepared for Phase 2/3)
-- Run this once in the Supabase SQL editor (or via `supabase db push`).

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type exercise_category as enum ('push', 'pull', 'legs', 'core', 'plyo', 'isolation', 'other');
create type exercise_measure  as enum ('weight_reps', 'bodyweight_plus_weight', 'reps_only', 'time', 'distance');
create type workout_type      as enum ('strength', 'run', 'plyo', 'other');
create type run_type          as enum ('easy', 'long', 'interval_4x4', 'tempo', 'race', 'other');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table user_settings (
  user_id          uuid primary key references auth.users on delete cascade,
  body_weight_kg   numeric(5,1),
  hr_max           int check (hr_max between 100 and 250),
  hr_rest          int check (hr_rest between 25 and 120),
  goal_distance_km numeric(6,3),
  goal_time_s      int check (goal_time_s > 0),
  goal_date        date
);

create table exercises (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users on delete cascade,
  name      text not null check (length(trim(name)) > 0),
  category  exercise_category not null default 'other',
  measure   exercise_measure  not null default 'weight_reps',
  archived  boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table workouts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  date         date not null default current_date,
  type         workout_type not null,
  duration_min int check (duration_min >= 0),
  rpe          numeric(3,1) check (rpe between 1 and 10),
  notes        text,
  created_at   timestamptz not null default now()
);
create index workouts_user_date_idx on workouts (user_id, date desc);

create table sets (
  id          uuid primary key default gen_random_uuid(),
  workout_id  uuid not null references workouts on delete cascade,
  exercise_id uuid not null references exercises on delete restrict,
  set_index   int  not null check (set_index >= 0),
  reps        int  check (reps >= 0),
  weight_kg   numeric(6,2),          -- for bodyweight_plus_weight: the EXTRA weight
  duration_s  int  check (duration_s >= 0),
  distance_m  numeric(8,1) check (distance_m >= 0), -- for measure = 'distance'
  rpe         numeric(3,1) check (rpe between 1 and 10),
  created_at  timestamptz not null default now()
);
create index sets_workout_idx  on sets (workout_id);
create index sets_exercise_idx on sets (exercise_id);

create table runs (
  workout_id  uuid primary key references workouts on delete cascade,
  distance_km numeric(6,3) not null check (distance_km > 0),
  duration_s  int not null check (duration_s > 0),
  avg_hr      int check (avg_hr between 30 and 250),
  max_hr      int check (max_hr between 30 and 250),
  run_type    run_type not null default 'easy'
);

-- prepared for Phase 3 (4x4 analysis)
create table run_intervals (
  id         uuid primary key default gen_random_uuid(),
  run_id     uuid not null references runs (workout_id) on delete cascade,
  idx        int  not null,
  duration_s int  check (duration_s > 0),
  avg_hr     int  check (avg_hr between 30 and 250),
  unique (run_id, idx)
);

-- filled from Phase 2 on (Apple Health ingest)
create table daily_health (
  user_id    uuid not null references auth.users on delete cascade,
  date       date not null,
  hrv_ms     numeric(6,1),   -- Apple Health SDNN, not RMSSD
  resting_hr int,
  sleep_min  int,
  source     text,
  raw        jsonb,
  primary key (user_id, date)
);

-- ---------------------------------------------------------------------------
-- Row Level Security: every row only visible/writable for its owner
-- ---------------------------------------------------------------------------
alter table user_settings enable row level security;
alter table exercises     enable row level security;
alter table workouts      enable row level security;
alter table sets          enable row level security;
alter table runs          enable row level security;
alter table run_intervals enable row level security;
alter table daily_health  enable row level security;

create policy "own settings"  on user_settings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own exercises" on exercises     for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own workouts"  on workouts      for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own health"    on daily_health  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- sets / runs have no user_id column: ownership via the parent workout
create policy "own sets" on sets for all
  using      (exists (select 1 from workouts w where w.id = workout_id and w.user_id = auth.uid()))
  with check (exists (select 1 from workouts w where w.id = workout_id and w.user_id = auth.uid())
              and exists (select 1 from exercises e where e.id = exercise_id and e.user_id = auth.uid()));

create policy "own runs" on runs for all
  using      (exists (select 1 from workouts w where w.id = workout_id and w.user_id = auth.uid()))
  with check (exists (select 1 from workouts w where w.id = workout_id and w.user_id = auth.uid()));

create policy "own run intervals" on run_intervals for all
  using      (exists (select 1 from workouts w where w.id = run_id and w.user_id = auth.uid()))
  with check (exists (select 1 from workouts w where w.id = run_id and w.user_id = auth.uid()));

-- ---------------------------------------------------------------------------
-- Seed: default settings + starter exercises for every new user
-- ---------------------------------------------------------------------------
create or replace function public.seed_user(uid uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into user_settings (user_id, goal_distance_km, goal_time_s, goal_date)
  values (uid, 21.0975, 6000, '2027-10-17')
  on conflict (user_id) do nothing;

  insert into exercises (user_id, name, category, measure) values
    (uid, 'Klimmzüge mit Gewicht',      'pull',      'bodyweight_plus_weight'),
    (uid, 'Dips mit Gewicht',           'push',      'bodyweight_plus_weight'),
    (uid, 'Kniebeuge',                  'legs',      'weight_reps'),
    (uid, 'Rumänisches Kreuzheben',     'legs',      'weight_reps'),
    (uid, 'Bankdrücken',                'push',      'weight_reps'),
    (uid, 'Bizepscurls',                'isolation', 'weight_reps'),
    (uid, 'Kettlebell Press',           'push',      'weight_reps'),
    (uid, 'Kettlebell Push Press',      'push',      'weight_reps'),
    (uid, 'Plank Drag',                 'core',      'reps_only'),
    (uid, 'Box Jumps',                  'plyo',      'reps_only'),
    (uid, 'Sprünge',                    'plyo',      'reps_only')
  on conflict (user_id, name) do nothing;
end;
$$;

-- only the trigger (and admins) may call seed_user directly
revoke execute on function public.seed_user(uuid) from public, anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.seed_user(new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- seed users that already existed before this migration
select public.seed_user(id) from auth.users;
