import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { getSettings, getWorkoutList } from "@/lib/queries";
import { addDays, efficiency, formatDuration, formatPace, pace, today, weekRange, weeklyDistance } from "@/lib/calc";
import { RUN_TYPE_LABEL, formatDateDe, formatNumber } from "@/lib/labels";
import { EfficiencyChart, PaceChart, WeeklyKmChart, type EfficiencyPoint, type PacePoint } from "@/components/charts";

export const dynamic = "force-dynamic";

const WEEKS = 12;

export default async function RunsPage() {
  const { supabase } = await requireUser();
  const now = today();
  const from = addDays(now, -7 * 26);
  const [workouts, settings] = await Promise.all([
    getWorkoutList(supabase, { from }),
    getSettings(supabase),
  ]);
  const runs = workouts
    .filter((w) => w.type === "run" && w.run)
    .map((w) => ({ ...w.run!, date: w.date, id: w.id }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const perWeek = weeklyDistance(runs);
  const weeks = weekRange(addDays(now, -7 * (WEEKS - 1)), now).map((week) => ({ week, km: perWeek[week] ?? 0 }));

  const pacePoints: PacePoint[] = runs.map((r) => ({
    date: r.date,
    run_type: r.run_type,
    pace: pace(r.distance_km, r.duration_s)!,
    distance_km: r.distance_km,
  }));

  const effPoints: EfficiencyPoint[] = runs
    .filter((r) => r.run_type === "easy" && r.avg_hr)
    .map((r) => ({
      date: r.date,
      efficiency: efficiency(r.distance_km, r.duration_s, r.avg_hr!)!,
      pace: pace(r.distance_km, r.duration_s)!,
      avg_hr: r.avg_hr!,
    }));

  const easyTooHard = settings?.hr_max
    ? runs.filter((r) => r.run_type === "easy" && r.avg_hr && r.avg_hr > settings.hr_max! * 0.75).length
    : 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="h1">Läufe</h1>
        <Link href="/workout/new?type=run" className="btn-primary min-h-10 px-4 text-sm">
          + Lauf
        </Link>
      </div>

      <section className="card">
        <h2 className="h2 mb-2">Wochenkilometer</h2>
        <WeeklyKmChart data={weeks} />
      </section>

      <section className="card">
        <h2 className="h2">Pace nach Lauftyp</h2>
        <p className="mb-2 text-xs text-muted">min/km – oben ist schneller. Letzte 6 Monate.</p>
        <PaceChart data={pacePoints} />
      </section>

      <section className="card">
        <h2 className="h2">Pace bei Puls (lockere Läufe)</h2>
        <p className="mb-2 text-xs text-muted">
          Geschwindigkeit (m/min) ÷ Ø-Puls. Steigt der Wert, wird deine Grundlagenausdauer besser.
        </p>
        <EfficiencyChart data={effPoints} />
        {easyTooHard > 0 && (
          <p className="mt-2 text-xs text-muted">
            {easyTooHard} lockere(r) Lauf/Läufe mit Ø-Puls über 75 % HFmax.
          </p>
        )}
      </section>

      <section className="flex flex-col gap-1.5">
        <h2 className="h2">Alle Läufe</h2>
        {runs.length === 0 && <p className="card text-muted">Noch keine Läufe.</p>}
        {[...runs].reverse().map((r) => (
          <Link key={r.id} href={`/workout/${r.id}`} className="card grid grid-cols-[1fr_auto] gap-x-2 p-3 active:bg-surface-2">
            <span className="font-medium">
              {RUN_TYPE_LABEL[r.run_type]} · {formatNumber(r.distance_km, 2)} km
            </span>
            <span className="text-sm text-muted">{formatDateDe(r.date)}</span>
            <span className="text-sm text-muted tabular-nums">
              {formatDuration(r.duration_s)} · {formatPace(pace(r.distance_km, r.duration_s))} /km
              {r.avg_hr ? ` · Ø ${r.avg_hr} bpm` : ""}
            </span>
          </Link>
        ))}
      </section>
    </div>
  );
}
