import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { getSettings, getWorkoutList } from "@/lib/queries";
import { WorkoutCard } from "@/components/WorkoutCard";
import { formatDuration, today, weekStart, addDays } from "@/lib/calc";
import { formatNumber, formatDateDe } from "@/lib/labels";
import { ensureActivePlan } from "@/lib/plan/store";
import { NextTraining } from "@/components/NextTraining";
import { deloadStatus, nextPlanDay } from "@/lib/calc";
import type { PlanMode } from "@/lib/plan/types";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { supabase } = await requireUser();
  const now = today();
  const monday = weekStart(now);

  const [thisWeek, recent, settings, plan] = await Promise.all([
    getWorkoutList(supabase, { from: monday }),
    getWorkoutList(supabase, { limit: 3 }),
    getSettings(supabase),
    ensureActivePlan(supabase),
  ]);

  const dayNames = Object.fromEntries((plan?.plan.days ?? []).map((d) => [d.id, d.name]));
  let nextTraining: React.ReactNode = null;
  if (plan && plan.plan.days.length) {
    const { data: planWorkouts } = await supabase
      .from("workouts")
      .select("id, date, plan_day_id, plan_mode, created_at")
      .eq("plan_id", plan.id)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(200);
    const pw = (planWorkouts ?? []) as { id: string; date: string; plan_day_id: string; plan_mode: PlanMode | null }[];
    const lastDateByDay: Record<string, string> = {};
    for (const w of pw) lastDateByDay[w.plan_day_id] ??= w.date;
    const latest = pw[0];
    let todayDay = latest?.date === now ? plan.plan.days.find((d) => d.id === latest.plan_day_id) : undefined;
    if (todayDay) {
      // only offer "continue" while today's plan workout is not finished yet
      const { count } = await supabase.from("sets").select("id", { count: "exact", head: true }).eq("workout_id", latest.id);
      const target = todayDay.exercises.filter((e) => !e.optional).reduce((n, e) => n + e.sets.length, 0);
      if ((count ?? 0) >= target) todayDay = undefined;
    }
    nextTraining = (
      <NextTraining
        plan={plan}
        nextDayId={nextPlanDay(plan.plan.days, latest?.plan_day_id ?? null)!}
        lastDateByDay={lastDateByDay}
        deload={deloadStatus(pw, now, plan.plan.rules ?? {})}
        todayWorkout={todayDay ? { id: latest.id, dayName: todayDay.name } : null}
      />
    );
  }

  const weekWorkouts = thisWeek.filter((w) => w.date <= addDays(monday, 6));
  const km = weekWorkouts.reduce((sum, w) => sum + (w.run?.distance_km ?? 0), 0);
  const gym = weekWorkouts.filter((w) => w.type === "strength").length;
  const runs = weekWorkouts.filter((w) => w.type === "run").length;

  const daysToGoal =
    settings?.goal_date != null
      ? Math.ceil((new Date(settings.goal_date).getTime() - new Date(now).getTime()) / 86_400_000)
      : null;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="h1">Diese Woche</h1>

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Einheiten" value={String(weekWorkouts.length)} sub={`${gym}× Kraft · ${runs}× Lauf`} />
        <Stat label="Kilometer" value={formatNumber(km, 1)} sub="Lauf" />
        <Stat
          label="Ziel"
          value={daysToGoal != null && daysToGoal >= 0 ? `${daysToGoal}` : "–"}
          sub={
            settings?.goal_time_s
              ? `Tage bis ${formatDuration(settings.goal_time_s)}`
              : "Ziel in Einstellungen"
          }
        />
      </div>

      {nextTraining ?? (
        <Link href="/workout/new" className="btn-primary min-h-16 text-lg">
          + Workout starten
        </Link>
      )}

      <Link href="/workout/new?type=run" className="btn-secondary min-h-14">
        🏃 Lauf eintragen
      </Link>

      <section className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <h2 className="h2">Letzte Workouts</h2>
          <Link href="/workouts" className="text-sm text-accent">
            Alle
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="card text-muted">Noch nichts geloggt. Los geht&apos;s!</p>
        ) : (
          recent.map((w) => <WorkoutCard key={w.id} w={w} dayNames={dayNames} />)
        )}
      </section>

      {settings?.goal_date && (
        <p className="text-center text-xs text-muted">
          Rennziel: {formatNumber(settings.goal_distance_km, 2)} km in {formatDuration(settings.goal_time_s)} am{" "}
          {formatDateDe(settings.goal_date, { day: "2-digit", month: "2-digit", year: "numeric" })}
        </p>
      )}
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="card flex flex-col gap-0.5 p-3">
      <span className="text-xs text-muted">{label}</span>
      <span className="text-2xl font-bold tabular-nums">{value}</span>
      <span className="text-[11px] leading-tight text-muted">{sub}</span>
    </div>
  );
}
