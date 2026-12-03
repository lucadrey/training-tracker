import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { SET_COLUMNS, getSettings, normalizeSet } from "@/lib/queries";
import { formatDuration, sessionMetric, summarizeSessions } from "@/lib/calc";
import { CATEGORY_LABEL, MEASURE_LABEL, formatDateDe, formatNumber } from "@/lib/labels";
import { ProgressChart, type ProgressPoint } from "@/components/charts";
import { formatSet } from "@/components/workout/format";
import type { Exercise, Measure } from "@/lib/types";

export const dynamic = "force-dynamic";

const METRIC: Record<Measure, { label: string; unit: string }> = {
  weight_reps: { label: "e1RM", unit: "kg" },
  bodyweight_plus_weight: { label: "e1RM", unit: "kg" },
  reps_only: { label: "Max. Wdh.", unit: "Wdh." },
  time: { label: "Längste Zeit", unit: "s" },
  distance: { label: "Weiteste Distanz", unit: "m" },
};

export default async function ExerciseProgressPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireUser();

  const { data: ex } = await supabase.from("exercises").select("id, name, category, measure, archived").eq("id", id).maybeSingle();
  if (!ex) notFound();
  const exercise = ex as Exercise;

  const [settings, setsRes] = await Promise.all([
    getSettings(supabase),
    supabase.from("sets").select(`${SET_COLUMNS}, workouts!inner(date)`).eq("exercise_id", id),
  ]);
  const bw = settings?.body_weight_kg ?? null;
  const rows = (setsRes.data ?? []).map((r) => ({
    ...normalizeSet(r),
    date: (r.workouts as unknown as { date: string }).date,
  }));

  const sessions = summarizeSessions(exercise.measure, rows, bw);
  const metric = METRIC[exercise.measure];
  const points: ProgressPoint[] = sessions
    .map((s) => ({
      date: s.date,
      value: sessionMetric(exercise.measure, s),
      best: s.bestSet ? formatSet(exercise.measure, s.bestSet) : "–",
      reliable: s.bestE1rmReliable,
    }))
    .filter((p): p is ProgressPoint => p.value != null);

  const latest = points[points.length - 1];
  const peak = points.reduce<ProgressPoint | null>((m, p) => (m == null || p.value > m.value ? p : m), null);
  const fmtVal = (v: number) => (exercise.measure === "time" ? formatDuration(v) : `${formatNumber(v, 1)} ${metric.unit}`);
  const isLoaded = exercise.measure === "weight_reps" || exercise.measure === "bodyweight_plus_weight";

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Link href="/exercises" className="text-sm text-muted">← Übungen</Link>
        <h1 className="h1">{exercise.name}</h1>
        <p className="text-sm text-muted">
          {CATEGORY_LABEL[exercise.category]} · {MEASURE_LABEL[exercise.measure]}
        </p>
      </div>

      {exercise.measure === "bodyweight_plus_weight" && (
        <p className="text-xs text-muted">
          e1RM inkl. Körpergewicht ({bw != null ? `${formatNumber(bw, 1)} kg, aktueller Wert aus den Einstellungen` : "nicht eingetragen"}).
          Angezeigt wird das Zusatzgewicht.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="card p-3">
          <div className="text-xs text-muted">{metric.label} zuletzt</div>
          <div className="text-2xl font-bold tabular-nums">{latest ? fmtVal(latest.value) : "–"}</div>
        </div>
        <div className="card p-3">
          <div className="text-xs text-muted">{metric.label} Bestwert</div>
          <div className="text-2xl font-bold tabular-nums">{peak ? fmtVal(peak.value) : "–"}</div>
        </div>
      </div>

      <section className="card">
        <h2 className="h2 mb-2">{metric.label}-Verlauf</h2>
        <ProgressChart data={points} unit={metric.unit} label={metric.label} />
      </section>

      <section className="card overflow-x-auto">
        <h2 className="h2 mb-2">Letzte Einheiten</h2>
        {sessions.length === 0 ? (
          <p className="text-sm text-muted">Noch keine Sätze geloggt.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted">
              <tr>
                <th className="py-1 pr-2 font-normal">Datum</th>
                <th className="py-1 pr-2 font-normal">Bester Satz</th>
                {isLoaded && <th className="py-1 pr-2 text-right font-normal">e1RM</th>}
                <th className="py-1 text-right font-normal">Sätze</th>
              </tr>
            </thead>
            <tbody>
              {[...sessions].reverse().slice(0, 15).map((s) => (
                <tr key={s.workout_id} className="border-t border-line">
                  <td className="py-2 pr-2">
                    <Link href={`/workout/${s.workout_id}`} className="underline decoration-line underline-offset-4">
                      {formatDateDe(s.date)}
                    </Link>
                  </td>
                  <td className="py-2 pr-2 tabular-nums">{s.bestSet ? formatSet(exercise.measure, s.bestSet) : "–"}</td>
                  {isLoaded && (
                    <td className="py-2 pr-2 text-right tabular-nums">
                      {s.bestE1rm != null ? formatNumber(s.bestE1rm, 1) : "–"}
                      {!s.bestE1rmReliable && <span title="> 12 Wdh., ungenau"> *</span>}
                    </td>
                  )}
                  <td className="py-2 text-right tabular-nums">{s.sets.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {sessions.some((s) => !s.bestE1rmReliable) && (
          <p className="mt-2 text-xs text-muted">* mehr als 12 Wdh. – e1RM-Schätzung ungenau</p>
        )}
      </section>
    </div>
  );
}
