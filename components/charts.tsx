"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";
import { formatPace } from "@/lib/calc";
import { RUN_TYPE_LABEL, formatDateDe, formatNumber } from "@/lib/labels";
import type { RunType } from "@/lib/types";

// Categorical slots (dark steps), validated against the card surface #15181d.
export const SERIES = ["#3987e5", "#d95926", "#199e70", "#c98500", "#d55181", "#008300"];
const RUN_TYPE_ORDER: RunType[] = ["easy", "long", "interval_4x4", "tempo", "race", "other"];
export const RUN_TYPE_COLOR = Object.fromEntries(RUN_TYPE_ORDER.map((t, i) => [t, SERIES[i]])) as Record<RunType, string>;

const AXIS = { stroke: "#2a2f37", tick: { fill: "#9097a1", fontSize: 11 }, tickLine: false } as const;
const GRID = <CartesianGrid stroke="#2a2f37" strokeDasharray="0" vertical={false} />;
const shortDate = (d: string) => formatDateDe(d, { day: "2-digit", month: "2-digit" });

function TooltipBox({ title, rows }: { title: string; rows: { label: string; value: string; color?: string }[] }) {
  return (
    <div className="rounded-lg border border-line bg-surface-2 px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 font-semibold text-fg">{title}</div>
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-2 text-fg">
          {r.color && <span className="h-2 w-2 rounded-full" style={{ background: r.color }} />}
          <span className="text-muted">{r.label}</span>
          <span className="ml-auto tabular-nums">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="flex h-48 items-center justify-center text-sm text-muted">{text}</div>;
}

// ---------------------------------------------------------------------------

export interface ProgressPoint {
  date: string;
  value: number;
  best: string;
  reliable: boolean;
}

/** Single-series progress line (e1RM, max reps, …). */
export function ProgressChart({ data, unit, label }: { data: ProgressPoint[]; unit: string; label: string }) {
  if (data.length === 0) return <Empty text="Noch keine Daten" />;
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
        {GRID}
        <XAxis dataKey="date" tickFormatter={shortDate} {...AXIS} minTickGap={24} />
        <YAxis {...AXIS} axisLine={false} domain={["auto", "auto"]} width={44} />
        <Tooltip
          cursor={{ stroke: "#9097a1", strokeWidth: 1 }}
          content={({ active, payload }: TooltipContentProps<ValueType, NameType>) => {
            const p = active && payload?.[0]?.payload as ProgressPoint | undefined;
            if (!p) return null;
            return (
              <TooltipBox
                title={formatDateDe(p.date)}
                rows={[
                  { label, value: `${formatNumber(p.value, 1)} ${unit}${p.reliable ? "" : " (ungenau)"}`, color: SERIES[0] },
                  { label: "Bester Satz", value: p.best },
                ]}
              />
            );
          }}
        />
        <Line
          type="monotone"
          dataKey="value"
          stroke={SERIES[0]}
          strokeWidth={2}
          dot={{ r: 4, fill: SERIES[0], stroke: "#15181d", strokeWidth: 2 }}
          activeDot={{ r: 6, stroke: "#15181d", strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

// ---------------------------------------------------------------------------

/** Stacked bars: working sets per category per week. */
export function CategoryWeeksChart({
  data,
  categories,
}: {
  data: Record<string, string | number>[];
  categories: { key: string; label: string }[];
}) {
  if (categories.length === 0) return <Empty text="Noch keine Sätze" />;
  const colorOf = (i: number) => SERIES[i % SERIES.length];
  return (
    <>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }} barCategoryGap={4}>
          {GRID}
          <XAxis dataKey="week" tickFormatter={shortDate} {...AXIS} minTickGap={16} />
          <YAxis {...AXIS} axisLine={false} width={44} allowDecimals={false} />
          <Tooltip
            cursor={{ fill: "rgba(255,255,255,0.05)" }}
            content={({ active, payload }: TooltipContentProps<ValueType, NameType>) => {
              const p = active && (payload?.[0]?.payload as Record<string, string | number> | undefined);
              if (!p) return null;
              const total = categories.reduce((n, c) => n + Number(p[c.key] ?? 0), 0);
              return (
                <TooltipBox
                  title={`Woche ab ${shortDate(String(p.week))} · ${total} Sätze`}
                  rows={categories
                    .map((c, i) => ({ label: c.label, value: String(p[c.key] ?? 0), color: colorOf(i) }))
                    .filter((r) => r.value !== "0")}
                />
              );
            }}
          />
          {categories.map((c, i) => (
            <Bar
              key={c.key}
              dataKey={c.key}
              stackId="v"
              fill={colorOf(i)}
              stroke="#15181d"
              strokeWidth={1}
              radius={i === categories.length - 1 ? [4, 4, 0, 0] : 0}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
      <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted">
        {categories.map((c, i) => (
          <span key={c.key} className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full" style={{ background: colorOf(i) }} />
            {c.label}
          </span>
        ))}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------

export function WeeklyKmChart({ data }: { data: { week: string; km: number }[] }) {
  if (data.every((d) => d.km === 0)) return <Empty text="Noch keine Läufe" />;
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }} barCategoryGap={2}>
        {GRID}
        <XAxis dataKey="week" tickFormatter={shortDate} {...AXIS} minTickGap={16} />
        <YAxis {...AXIS} axisLine={false} width={44} />
        <Tooltip
          cursor={{ fill: "rgba(255,255,255,0.05)" }}
          content={({ active, payload }: TooltipContentProps<ValueType, NameType>) => {
            const p = active && (payload?.[0]?.payload as { week: string; km: number } | undefined);
            if (!p) return null;
            return <TooltipBox title={`Woche ab ${shortDate(p.week)}`} rows={[{ label: "Kilometer", value: formatNumber(p.km, 1), color: SERIES[0] }]} />;
          }}
        />
        <Bar dataKey="km" fill={SERIES[0]} radius={[4, 4, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

// ---------------------------------------------------------------------------

export interface PacePoint {
  date: string;
  run_type: RunType;
  pace: number;
  distance_km: number;
}

/** Pace over time, one line per run type; y-axis reversed so "up" = faster. */
export function PaceChart({ data }: { data: PacePoint[] }) {
  const present = RUN_TYPE_ORDER.filter((t) => data.some((d) => d.run_type === t));
  const [hidden, setHidden] = useState<RunType[]>([]);
  if (data.length === 0) return <Empty text="Noch keine Läufe" />;

  const shown = present.filter((t) => !hidden.includes(t));
  const dates = [...new Set(data.map((d) => d.date))].sort();
  // one row per date, one column per run type (multiple same-day runs: faster wins)
  const rows = dates.map((date) => {
    const row: Record<string, number | string> = { date };
    for (const d of data.filter((x) => x.date === date)) {
      const prev = row[d.run_type] as number | undefined;
      row[d.run_type] = prev == null ? d.pace : Math.min(prev, d.pace);
    }
    return row;
  });

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lauftypen">
        {present.map((t) => {
          const on = !hidden.includes(t);
          return (
            <button
              key={t}
              onClick={() => setHidden((h) => (on ? [...h, t] : h.filter((x) => x !== t)))}
              className={`flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs ${
                on ? "border-line bg-surface-2 text-fg" : "border-line text-muted line-through"
              }`}
              aria-pressed={on}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: on ? RUN_TYPE_COLOR[t] : "transparent", border: `2px solid ${RUN_TYPE_COLOR[t]}` }} />
              {RUN_TYPE_LABEL[t]}
            </button>
          );
        })}
      </div>
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          {GRID}
          <XAxis dataKey="date" tickFormatter={shortDate} {...AXIS} minTickGap={24} />
          <YAxis {...AXIS} axisLine={false} reversed domain={["dataMin - 10", "dataMax + 10"]} tickFormatter={(v) => formatPace(v)} width={44} />
          <Tooltip
            cursor={{ stroke: "#9097a1", strokeWidth: 1 }}
            content={({ active, payload, label }: TooltipContentProps<ValueType, NameType>) => {
              if (!active || !payload?.length) return null;
              return (
                <TooltipBox
                  title={formatDateDe(String(label))}
                  rows={payload.map((p) => ({
                    label: RUN_TYPE_LABEL[p.dataKey as RunType],
                    value: `${formatPace(p.value as number)} /km`,
                    color: RUN_TYPE_COLOR[p.dataKey as RunType],
                  }))}
                />
              );
            }}
          />
          {shown.map((t) => (
            <Line
              key={t}
              type="monotone"
              dataKey={t}
              stroke={RUN_TYPE_COLOR[t]}
              strokeWidth={2}
              connectNulls
              dot={{ r: 4, fill: RUN_TYPE_COLOR[t], stroke: "#15181d", strokeWidth: 2 }}
              activeDot={{ r: 6, stroke: "#15181d", strokeWidth: 2 }}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ---------------------------------------------------------------------------

export interface EfficiencyPoint {
  date: string;
  efficiency: number;
  pace: number;
  avg_hr: number;
}

export function EfficiencyChart({ data }: { data: EfficiencyPoint[] }) {
  if (data.length === 0) return <Empty text="Lockere Läufe mit Ø-Puls eintragen" />;
  return (
    <ResponsiveContainer width="100%" height={200}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
        {GRID}
        <XAxis dataKey="date" tickFormatter={shortDate} {...AXIS} minTickGap={24} />
        <YAxis {...AXIS} axisLine={false} domain={["auto", "auto"]} tickFormatter={(v) => formatNumber(v, 2)} width={44} />
        <Tooltip
          cursor={{ stroke: "#9097a1", strokeWidth: 1 }}
          content={({ active, payload }: TooltipContentProps<ValueType, NameType>) => {
            const p = active && (payload?.[0]?.payload as EfficiencyPoint | undefined);
            if (!p) return null;
            return (
              <TooltipBox
                title={formatDateDe(p.date)}
                rows={[
                  { label: "Effizienz", value: formatNumber(p.efficiency, 3), color: SERIES[0] },
                  { label: "Pace", value: `${formatPace(p.pace)} /km` },
                  { label: "Ø-Puls", value: String(p.avg_hr) },
                ]}
              />
            );
          }}
        />
        <Line
          type="monotone"
          dataKey="efficiency"
          stroke={SERIES[0]}
          strokeWidth={2}
          dot={{ r: 4, fill: SERIES[0], stroke: "#15181d", strokeWidth: 2 }}
          activeDot={{ r: 6, stroke: "#15181d", strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
