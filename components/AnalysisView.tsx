"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  addDays,
  formatDuration,
  isPlateau,
  personalRecords,
  sessionValue,
  summarizeSessions,
  today,
  trend,
  weekStart,
  weeklyCategoryRows,
  type AnalysisMetric,
  type Point,
} from "@/lib/calc";
import { formatDateDe, formatNumber } from "@/lib/labels";
import { CategoryWeeksChart, ProgressChart, type ProgressPoint } from "@/components/charts";
import { formatSet } from "@/components/workout/format";
import type { Exercise, Measure } from "@/lib/types";

export interface AnalysisSet {
  workout_id: string;
  exercise_id: string;
  date: string;
  set_index: number;
  reps: number | null;
  weight_kg: number | null;
  duration_s: number | null;
  distance_m: number | null;
}

interface Props {
  exercises: Exercise[];
  sets: AnalysisSet[];
  planExerciseIds: string[];
  strengthDates: string[];
  bodyWeightKg: number | null;
}

const WEEKS = 8;
/** ≤ 6 colour slots: plyo + other share one. */
const VOLUME_CATS = [
  { key: "push", label: "Push" },
  { key: "pull", label: "Pull" },
  { key: "isolation", label: "Isolation" },
  { key: "legs", label: "Beine" },
  { key: "core", label: "Core" },
  { key: "other", label: "Sonstiges" },
];

const loaded = (m: Measure) => m === "weight_reps" || m === "bodyweight_plus_weight";

function metricsFor(m: Measure): { key: AnalysisMetric; label: string; unit: string }[] {
  if (loaded(m))
    return [
      { key: "main", label: "e1RM", unit: "kg" },
      { key: "max_weight", label: m === "bodyweight_plus_weight" ? "Max. Zusatz" : "Max. Gewicht", unit: "kg" },
      { key: "tonnage", label: "Volumen", unit: "kg" },
      { key: "total_reps", label: "Wdh. gesamt", unit: "Wdh." },
    ];
  if (m === "reps_only")
    return [
      { key: "main", label: "Max. Wdh.", unit: "Wdh." },
      { key: "total_reps", label: "Wdh. gesamt", unit: "Wdh." },
    ];
  if (m === "time") return [{ key: "main", label: "Längste Zeit", unit: "s" }];
  return [{ key: "main", label: "Weiteste Distanz", unit: "m" }];
}

export function AnalysisView({ exercises, sets, planExerciseIds, strengthDates, bodyWeightKg }: Props) {
  const now = today();
  const byId = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);

  // sets grouped per exercise
  const setsByEx = useMemo(() => {
    const m = new Map<string, AnalysisSet[]>();
    for (const s of sets) m.set(s.exercise_id, [...(m.get(s.exercise_id) ?? []), s]);
    return m;
  }, [sets]);

  // selectable exercises: plan order first, then others with data (most sessions first)
  const options = useMemo(() => {
    const withData = [...setsByEx.keys()].filter((id) => byId.has(id));
    const rest = withData
      .filter((id) => !planExerciseIds.includes(id))
      .sort((a, b) => new Set(setsByEx.get(b)!.map((s) => s.workout_id)).size - new Set(setsByEx.get(a)!.map((s) => s.workout_id)).size);
    return {
      plan: planExerciseIds.filter((id) => byId.has(id)),
      other: rest,
    };
  }, [setsByEx, byId, planExerciseIds]);

  const firstWithData = options.plan.find((id) => setsByEx.has(id)) ?? options.other[0] ?? options.plan[0] ?? null;
  const [selected, setSelected] = useState<string | null>(firstWithData);
  const [metric, setMetric] = useState<AnalysisMetric>("main");

  // ---- overview: frequency + weekly sets per category
  const weeks = useMemo(() => {
    const monday = weekStart(now);
    return Array.from({ length: WEEKS }, (_, i) => addDays(monday, -7 * (WEEKS - 1 - i)));
  }, [now]);
  const volumeRows = useMemo(
    () =>
      weeklyCategoryRows(
        sets.map((s) => {
          const c = byId.get(s.exercise_id)?.category ?? "other";
          return { date: s.date, category: c === "plyo" ? "other" : c };
        }),
        weeks,
        VOLUME_CATS.map((c) => c.key),
      ),
    [sets, byId, weeks],
  );
  const usedCats = VOLUME_CATS.filter((c) => volumeRows.some((r) => (r[c.key] as number) > 0));
  const last4 = strengthDates.filter((d) => d > addDays(now, -28)).length;
  const setsLast4 = sets.filter((s) => s.date > addDays(now, -28)).length;

  // ---- per-exercise quick trends (for the list)
  const trends = useMemo(() => {
    return [...options.plan, ...options.other]
      .map((id) => {
        const ex = byId.get(id)!;
        const pts = points(ex.measure, setsByEx.get(id) ?? [], bodyWeightKg, "main");
        return { ex, pts, t: trend(pts, now), plateau: isPlateau(pts) };
      })
      .filter((x) => x.pts.length > 0);
  }, [options, byId, setsByEx, bodyWeightKg, now]);

  // ---- selected exercise
  const ex = selected ? byId.get(selected) ?? null : null;
  const metrics = ex ? metricsFor(ex.measure) : [];
  const m = metrics.find((x) => x.key === metric) ?? metrics[0];
  const sessions = ex ? summarizeSessions(ex.measure, setsByEx.get(ex.id) ?? [], bodyWeightKg) : [];
  const chart: ProgressPoint[] = ex && m
    ? sessions
        .map((s) => ({
          date: s.date,
          value: sessionValue(ex.measure, s, m.key) ?? NaN,
          best: s.bestSet ? formatSet(ex.measure, s.bestSet) : "–",
          reliable: m.key !== "main" || s.bestE1rmReliable,
        }))
        .filter((p) => !Number.isNaN(p.value))
    : [];
  const t = trend(chart, now);
  const prs = personalRecords(chart).reverse().slice(0, 5);
  const plateau = m?.key === "main" && isPlateau(chart);
  const fmt = (v: number) => (ex?.measure === "time" && m?.key === "main" ? formatDuration(v) : `${formatNumber(v, 1)} ${m?.unit ?? ""}`);
  const fmtChange = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "±") + (ex?.measure === "time" && m?.key === "main" ? formatDuration(Math.abs(v)) : `${formatNumber(Math.abs(v), 1)} ${m?.unit ?? ""}`);

  if (sets.length === 0)
    return <p className="card text-muted">Noch keine Sätze geloggt – nach dem ersten Training siehst du hier deinen Fortschritt.</p>;

  return (
    <>
      {/* ---------- overview */}
      <div className="grid grid-cols-2 gap-3">
        <div className="card p-3">
          <div className="text-xs text-muted">Krafttrainings</div>
          <div className="text-2xl font-bold tabular-nums">{formatNumber(last4 / 4, 1)}</div>
          <div className="text-[11px] text-muted">pro Woche (letzte 4 Wochen)</div>
        </div>
        <div className="card p-3">
          <div className="text-xs text-muted">Arbeitssätze</div>
          <div className="text-2xl font-bold tabular-nums">{formatNumber(setsLast4 / 4, 0)}</div>
          <div className="text-[11px] text-muted">pro Woche (letzte 4 Wochen)</div>
        </div>
      </div>

      <section className="card">
        <h2 className="h2 mb-2">Sätze pro Woche</h2>
        <CategoryWeeksChart data={volumeRows} categories={usedCats} />
      </section>

      {/* ---------- exercise */}
      <section className="card flex flex-col gap-3">
        <div>
          <label className="label" htmlFor="ex">Übung</label>
          <select id="ex" className="input" value={selected ?? ""} onChange={(e) => setSelected(e.target.value)}>
            {options.plan.length > 0 && (
              <optgroup label="Trainingsplan">
                {options.plan.map((id) => (
                  <option key={id} value={id}>
                    {byId.get(id)!.name}
                    {setsByEx.has(id) ? "" : " (noch keine Daten)"}
                  </option>
                ))}
              </optgroup>
            )}
            {options.other.length > 0 && (
              <optgroup label="Weitere">
                {options.other.map((id) => (
                  <option key={id} value={id}>
                    {byId.get(id)!.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </div>

        {metrics.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {metrics.map((x) => (
              <button
                key={x.key}
                onClick={() => setMetric(x.key)}
                className={`min-h-10 rounded-full px-3 text-sm ${m?.key === x.key ? "bg-accent text-accent-fg" : "bg-surface-2 text-muted"}`}
              >
                {x.label}
              </button>
            ))}
          </div>
        )}

        {ex && m && (
          <>
            <div className="grid grid-cols-3 gap-2">
              <Tile label="Zuletzt" value={t ? fmt(t.current) : "–"} />
              <Tile label="Bestwert" value={t ? fmt(t.best) : "–"} />
              <Tile
                label="4 Wochen"
                value={t && chart.length > 1 ? fmtChange(t.change) : "–"}
                sub={t?.changePct != null && chart.length > 1 ? `${t.changePct > 0 ? "+" : ""}${formatNumber(t.changePct, 1)} %` : undefined}
                tone={t && chart.length > 1 ? (t.change > 0 ? "up" : t.change < 0 ? "down" : undefined) : undefined}
              />
            </div>
            {plateau && (
              <p className="rounded-xl bg-surface-2 px-3 py-2 text-sm">
                ⚠︎ Plateau: seit 4 Einheiten kein neuer Bestwert. Ggf. Deload, Wiederholungsbereich oder Übungsvariante wechseln.
              </p>
            )}
            {ex.measure === "bodyweight_plus_weight" && m.key === "main" &&
              (bodyWeightKg != null ? (
                <p className="text-xs text-muted">e1RM inkl. Körpergewicht ({formatNumber(bodyWeightKg, 1)} kg).</p>
              ) : (
                <p className="text-xs text-muted">
                  Für das e1RM <Link href="/settings" className="text-accent underline">Körpergewicht eintragen</Link> – oder „
                  {metrics[1]?.label}“ ansehen.
                </p>
              ))}
            <ProgressChart data={chart} unit={m.unit} label={m.label} />

            {prs.length > 0 && (
              <div>
                <h3 className="mb-1 text-sm font-semibold">Bestleistungen</h3>
                <ul className="flex flex-col text-sm">
                  {prs.map((p) => (
                    <li key={p.date} className="flex justify-between border-t border-line py-1.5">
                      <span className="text-muted">{formatDateDe(p.date)}</span>
                      <span className="tabular-nums">
                        🏆 {fmt(p.value)} <span className="text-xs text-accent">{fmtChange(p.value - p.previous)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <Link href={`/exercises/${ex.id}`} className="text-sm text-accent">
              Alle Einheiten dieser Übung →
            </Link>
          </>
        )}
      </section>

      {/* ---------- all exercises at a glance */}
      {trends.length > 0 && (
        <section className="card">
          <h2 className="h2 mb-1">Alle Übungen · 4 Wochen</h2>
          <ul className="flex flex-col">
            {trends.map(({ ex: e, t: tr, plateau: pl, pts }) => (
              <li key={e.id}>
                <button
                  className="flex min-h-12 w-full items-center justify-between gap-2 border-t border-line text-left text-sm"
                  onClick={() => {
                    setSelected(e.id);
                    setMetric("main");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  <span className="truncate">
                    {e.name}
                    {pl && <span className="ml-1 text-xs text-muted">· Plateau</span>}
                  </span>
                  <span
                    className={`shrink-0 tabular-nums ${
                      tr && pts.length > 1 && tr.change > 0 ? "text-accent" : tr && pts.length > 1 && tr.change < 0 ? "text-danger" : "text-muted"
                    }`}
                  >
                    {tr && pts.length > 1 && tr.changePct != null ? `${tr.changePct > 0 ? "+" : ""}${formatNumber(tr.changePct, 1)} %` : "neu"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">Veränderung des Hauptwerts (e1RM bzw. Max. Wdh.) gegenüber vor 4 Wochen.</p>
        </section>
      )}
    </>
  );
}

function points(measure: Measure, sets: AnalysisSet[], bw: number | null, metric: AnalysisMetric): Point[] {
  return summarizeSessions(measure, sets, bw)
    .map((s) => ({ date: s.date, value: sessionValue(measure, s, metric) }))
    .filter((p): p is Point => p.value != null);
}

function Tile({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "up" | "down" }) {
  return (
    <div className="rounded-xl bg-surface-2 p-2">
      <div className="text-[11px] text-muted">{label}</div>
      <div className={`text-base font-bold tabular-nums ${tone === "up" ? "text-accent" : tone === "down" ? "text-danger" : ""}`}>{value}</div>
      {sub && <div className="text-[11px] text-muted tabular-nums">{sub}</div>}
    </div>
  );
}
