"use client";

import { useState } from "react";
import type { LoadType, PlanCategory, PlanExercise, PlanSet, PlanSetType } from "@/lib/plan/types";
import { formatRestInput, formatWarmupSets, parseDecimal, parseRest, parseWarmupSets } from "@/lib/calc";
import { LOAD_TYPE_LABEL, PLAN_CATEGORY_LABEL, SET_TYPE_LABEL, TECHNIQUE_LABEL, formatNumber } from "@/lib/labels";
import { loadText } from "@/components/workout/PlanLogger";

const SET_TYPES: PlanSetType[] = ["top", "backoff", "working"];
const TECHNIQUES = ["", ...Object.keys(TECHNIQUE_LABEL)];

/** One-line summary: "Top 3–5 @ +60 kg · 2× Back-off max" */
export function exerciseSummary(ex: PlanExercise): string {
  const groups: string[] = [];
  let i = 0;
  while (i < ex.sets.length) {
    const s = ex.sets[i];
    let n = 1;
    while (
      i + n < ex.sets.length &&
      ex.sets[i + n].type === s.type &&
      ex.sets[i + n].amrap === s.amrap &&
      JSON.stringify(ex.sets[i + n].reps) === JSON.stringify(s.reps) &&
      ex.sets[i + n].load === s.load
    )
      n++;
    const reps = s.amrap ? "max" : s.reps ? `${s.reps.min}–${s.reps.max}` : "?";
    const load = s.load != null ? ` @ ${loadText(ex.loadType, s.load)}` : s.loadPctOfTop ? ` @ ${s.loadPctOfTop} %` : "";
    const label = s.type === "top" ? "Top " : s.type === "backoff" ? "Back-off " : "";
    groups.push(`${label}${n}×${reps}${load}`);
    i += n;
  }
  const tech = ex.sets.map((s) => s.technique).filter(Boolean) as string[];
  return groups.join(" · ") + (tech.length ? ` · ${[...new Set(tech)].map((t) => TECHNIQUE_LABEL[t] ?? t).join(", ")}` : "");
}

interface Props {
  ex: PlanExercise;
  index: number;
  count: number;
  onChange: (ex: PlanExercise) => void;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
}

export function ExerciseEditor({ ex, index, count, onChange, onMove, onDelete }: Props) {
  const [open, setOpen] = useState(false);
  const [restText, setRestText] = useState(formatRestInput(ex.restSec));
  const [warmText, setWarmText] = useState(formatWarmupSets(ex.warmupSets));
  const restBad = parseRest(restText) === null;
  const warmBad = parseWarmupSets(warmText) === null;

  const upd = (patch: Partial<PlanExercise>) => onChange({ ...ex, ...patch });
  const updSet = (i: number, patch: Partial<PlanSet>) =>
    upd({ sets: ex.sets.map((s, k) => (k === i ? cleanSet({ ...s, ...patch }) : s)) });
  const hasTop = ex.sets.some((s) => s.type === "top");

  return (
    <div className="rounded-xl bg-surface-2">
      <div className="flex items-stretch">
        <button className="min-h-14 flex-1 px-3 py-2 text-left" onClick={() => setOpen((o) => !o)}>
          <div className="font-medium">
            {index + 1}. {ex.name || "Neue Übung"}
            {ex.superset && <span className="ml-1 text-xs text-muted">[{ex.superset}]</span>}
            {ex.optional && <span className="ml-1 text-xs text-muted">(optional)</span>}
          </div>
          <div className="text-xs text-muted">{exerciseSummary(ex)}</div>
        </button>
        <div className="flex flex-col">
          <button className="h-7 w-10 text-muted disabled:opacity-30" disabled={index === 0} onClick={() => onMove(-1)} aria-label="nach oben">
            ▲
          </button>
          <button className="h-7 w-10 text-muted disabled:opacity-30" disabled={index === count - 1} onClick={() => onMove(1)} aria-label="nach unten">
            ▼
          </button>
        </div>
      </div>

      {open && (
        <div className="flex flex-col gap-3 border-t border-line p-3">
          <div>
            <label className="label">Name</label>
            <input
              className="input"
              value={ex.name}
              // a renamed exercise is matched again by name (history follows the name)
              onChange={(e) => upd({ name: e.target.value, exerciseId: undefined })}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">Art</label>
              <select className="input" value={ex.category} onChange={(e) => upd({ category: e.target.value as PlanCategory })}>
                {Object.entries(PLAN_CATEGORY_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Gewicht</label>
              <select className="input" value={ex.loadType} onChange={(e) => upd({ loadType: e.target.value as LoadType, exerciseId: undefined })}>
                {Object.entries(LOAD_TYPE_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Supersatz</label>
              <input className="input" placeholder="z. B. A3" value={ex.superset ?? ""} onChange={(e) => upd({ superset: e.target.value.trim() || null })} />
            </div>
            <div>
              <label className="label">Pause (s)</label>
              <input
                className={`input ${restBad ? "border-danger" : ""}`}
                inputMode="numeric"
                placeholder="60 oder 120-180"
                value={restText}
                onChange={(e) => {
                  setRestText(e.target.value);
                  const r = parseRest(e.target.value);
                  if (r !== null) upd({ restSec: r });
                }}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-4">
            <label className="flex min-h-10 items-center gap-2 text-sm">
              <input type="checkbox" className="h-5 w-5" checked={!!ex.perSide} onChange={(e) => upd({ perSide: e.target.checked || undefined })} />
              pro Seite
            </label>
            <label className="flex min-h-10 items-center gap-2 text-sm">
              <input type="checkbox" className="h-5 w-5" checked={!!ex.optional} onChange={(e) => upd({ optional: e.target.checked || undefined })} />
              optional
            </label>
          </div>
          <div>
            <label className="label">Aufwärmsätze (Wdh.x kg)</label>
            <input
              className={`input ${warmBad ? "border-danger" : ""}`}
              placeholder="8x0, 5x20, 3x40"
              value={warmText}
              onChange={(e) => {
                setWarmText(e.target.value);
                const w = parseWarmupSets(e.target.value);
                if (w !== null) upd({ warmupSets: w.length ? w : undefined });
              }}
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="label mb-0">Sätze</span>
            {ex.sets.map((s, i) => (
              <div key={i} className="grid grid-cols-[auto_1fr_auto] items-start gap-2 rounded-lg border border-line p-2">
                <span className="pt-3 text-sm text-muted">{i + 1}</span>
                <div className="grid grid-cols-2 gap-2">
                  <select className="input min-h-10" value={s.type} onChange={(e) => updSet(i, { type: e.target.value as PlanSetType })}>
                    {SET_TYPES.map((t) => (
                      <option key={t} value={t}>{SET_TYPE_LABEL[t]}</option>
                    ))}
                  </select>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="h-5 w-5" checked={!!s.amrap} onChange={(e) => updSet(i, { amrap: e.target.checked })} />
                    max. Wdh.
                  </label>
                  {!s.amrap && (
                    <div className="col-span-2 flex items-center gap-2">
                      <NumField value={s.reps?.min ?? null} placeholder="min" onChange={(v) => updSet(i, { reps: { min: v ?? 1, max: Math.max(v ?? 1, s.reps?.max ?? v ?? 1) } })} />
                      <span className="text-muted">–</span>
                      <NumField value={s.reps?.max ?? null} placeholder="max" onChange={(v) => updSet(i, { reps: { min: s.reps?.min ?? v ?? 1, max: v ?? s.reps?.min ?? 1 } })} />
                      <span className="text-sm text-muted">Wdh.</span>
                    </div>
                  )}
                  {s.type === "backoff" && hasTop ? (
                    <div className="col-span-2 flex items-center gap-2">
                      <NumField value={s.loadPctOfTop ?? null} placeholder="%" onChange={(v) => updSet(i, { loadPctOfTop: v ?? undefined, load: v != null ? null : s.load })} />
                      <span className="text-sm text-muted">% vom Top-Satz oder</span>
                      <NumField decimals value={s.load ?? null} placeholder="kg" onChange={(v) => updSet(i, { load: v, loadPctOfTop: v != null ? undefined : s.loadPctOfTop })} />
                      <span className="text-sm text-muted">kg</span>
                    </div>
                  ) : (
                    <div className="col-span-2 flex items-center gap-2">
                      <NumField decimals value={s.load ?? null} placeholder="frei" onChange={(v) => updSet(i, { load: v })} />
                      <span className="text-sm text-muted">{ex.loadType === "added" ? "kg Zusatz (Startwert)" : "kg (Startwert, leer = frei)"}</span>
                    </div>
                  )}
                  <select className="input col-span-2 min-h-10" value={s.technique ?? ""} onChange={(e) => updSet(i, { technique: e.target.value || null })}>
                    {TECHNIQUES.map((t) => (
                      <option key={t} value={t}>{t ? TECHNIQUE_LABEL[t] : "keine Technik"}</option>
                    ))}
                  </select>
                </div>
                <button
                  className="h-10 w-10 rounded-lg text-danger disabled:opacity-30"
                  disabled={ex.sets.length <= 1}
                  onClick={() => upd({ sets: ex.sets.filter((_, k) => k !== i) })}
                  aria-label={`Satz ${i + 1} löschen`}
                >
                  ✕
                </button>
              </div>
            ))}
            <button className="btn-secondary min-h-10" onClick={() => upd({ sets: [...ex.sets, { ...ex.sets[ex.sets.length - 1], technique: null }] })}>
              + Satz
            </button>
          </div>

          {hasTop && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted">Steigern, wenn Top-Satz</span>
              <NumField
                value={ex.progression?.targetReps ?? ex.sets.find((s) => s.type === "top")?.reps?.max ?? null}
                placeholder="Wdh."
                onChange={(v) => upd({ progression: { trigger: "top_set_reps", targetReps: v ?? 5, incrementKg: ex.progression?.incrementKg ?? 2.5 } })}
              />
              <span className="text-muted">Wdh. schafft, um</span>
              <NumField
                decimals
                value={ex.progression?.incrementKg ?? 2.5}
                placeholder="kg"
                onChange={(v) => upd({ progression: { trigger: "top_set_reps", targetReps: ex.progression?.targetReps ?? 5, incrementKg: v ?? 2.5 } })}
              />
              <span className="text-muted">kg</span>
            </div>
          )}

          <div>
            <label className="label">Notiz</label>
            <input className="input" value={ex.note ?? ""} onChange={(e) => upd({ note: e.target.value || undefined })} />
          </div>

          <button className="btn-danger min-h-10" onClick={onDelete}>
            Übung entfernen
          </button>
        </div>
      )}
    </div>
  );
}

function cleanSet(s: PlanSet): PlanSet {
  const out = { ...s };
  if (out.amrap) delete out.reps;
  else if (!out.reps) out.reps = { min: 8, max: 12 };
  if (out.type !== "backoff") delete out.loadPctOfTop;
  if (!out.amrap) delete out.amrap;
  return out;
}

function NumField({
  value,
  onChange,
  placeholder,
  decimals = false,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  placeholder?: string;
  decimals?: boolean;
}) {
  const [text, setText] = useState(value == null ? "" : formatNumber(value, 2));
  return (
    <input
      className="input min-h-10 w-20 text-center"
      inputMode={decimals ? "decimal" : "numeric"}
      placeholder={placeholder}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const n = parseDecimal(e.target.value);
        if (e.target.value.trim() === "") onChange(null);
        else if (n != null) onChange(decimals ? n : Math.round(n));
      }}
    />
  );
}
