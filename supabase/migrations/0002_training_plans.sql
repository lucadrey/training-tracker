-- Training plans: the plan is stored as JSON in the same format it is written in
-- (days → exercises → sets, rules, reentry phases). Workouts remember which plan
-- day and mode (normal / deload / reentry) they were started from.

create table training_plans (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  name       text not null default 'Trainingsplan',
  plan       jsonb not null,
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- at most one active plan per user
create unique index training_plans_one_active on training_plans (user_id) where active;

alter table training_plans enable row level security;
create policy "own plans" on training_plans for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger training_plans_touch
  before update on training_plans
  for each row execute function public.touch_updated_at();

alter table workouts
  add column plan_id     uuid references training_plans on delete set null,
  add column plan_day_id text,
  add column plan_mode   text check (plan_mode in ('normal', 'deload', 'reentry_1', 'reentry_2', 'reentry_3'));

alter table sets
  add column set_type  text check (set_type in ('warmup', 'top', 'backoff', 'working')),
  add column technique text;
