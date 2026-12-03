"use client";

import Link from "next/link";
import { setE1rm, type SetValues } from "@/lib/calc";
import type { Exercise } from "@/lib/types";
import { formatNumber } from "@/lib/labels";
import { Stepper } from "@/components/Stepper";

const RPE_OPTIONS = [6, 7, 7.5, 8, 8.5, 9, 9.5, 10];

export function SetEditor({
  exercise,
  draft,
  setDraft,
  bodyWeightKg,
  editing,
  busy,
  onSave,
  onDelete,
  onCancel,
  saveLabel,
}: {
  exercise: Exercise;
  draft: SetValues;
  setDraft: (v: SetValues) => void;
  bodyWeightKg: number | null;
  editing: boolean;
  busy: boolean;
  onSave: () => void;
  onDelete: () => void;
  onCancel: () => void;
  saveLabel?: string;
}) {
  const m = exercise.measure;
  const upd = (patch: Partial<SetValues>) => setDraft({ ...draft, ...patch });
  const est = setE1rm(m, draft, bodyWeightKg);
  const valid =
    m === "time" ? (draft.duration_s ?? 0) > 0 : m === "distance" ? (draft.distance_m ?? 0) > 0 : (draft.reps ?? 0) > 0;

  return (
    <div className="flex flex-col gap-3 border-t border-line pt-3">
      <div className="grid grid-cols-1 gap-3">
        {(m === "weight_reps" || m === "bodyweight_plus_weight") && (
          <Stepper
            label={m === "bodyweight_plus_weight" ? "Zusatzgewicht" : "Gewicht"}
            unit="kg"
            value={draft.weight_kg}
            onChange={(v) => upd({ weight_kg: v })}
            delta={m === "bodyweight_plus_weight" ? 1.25 : 2.5}
            decimals
          />
        )}
        {(m === "weight_reps" || m === "bodyweight_plus_weight" || m === "reps_only") && (
          <Stepper label="Wiederholungen" value={draft.reps} onChange={(v) => upd({ reps: v })} delta={1} />
        )}
        {m === "time" && (
          <Stepper label="Dauer" unit="s" value={draft.duration_s} onChange={(v) => upd({ duration_s: v })} delta={5} />
        )}
        {m === "distance" && (
          <Stepper label="Distanz" unit="m" value={draft.distance_m} onChange={(v) => upd({ distance_m: v })} delta={10} />
        )}
      </div>

      <div>
        <span className="mb-1 block text-xs text-muted">RPE (optional)</span>
        <div className="flex gap-1">
          {RPE_OPTIONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => upd({ rpe: draft.rpe === r ? null : r })}
              className={`h-10 flex-1 rounded-lg text-sm tabular-nums ${
                draft.rpe === r ? "bg-accent font-bold text-accent-fg" : "bg-surface-2 text-muted"
              }`}
            >
              {formatNumber(r, 1)}
            </button>
          ))}
        </div>
      </div>

      {est && (
        <p className="text-center text-xs text-muted">
          e1RM ≈ {formatNumber(est.value, 1)} kg
          {m === "bodyweight_plus_weight" && " (inkl. Körpergewicht)"}
          {!est.reliable && " · ungenau (> 12 Wdh.)"}
        </p>
      )}
      {m === "bodyweight_plus_weight" && bodyWeightKg == null && (
        <p className="text-center text-xs text-muted">
          Für e1RM <Link href="/settings" className="text-accent underline">Körpergewicht eintragen</Link>.
        </p>
      )}

      <button className="btn-primary min-h-16 text-lg" disabled={busy || !valid} onClick={onSave}>
        {busy ? "…" : editing ? "Änderung speichern" : (saveLabel ?? "✓ Satz speichern")}
      </button>
      {editing && (
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-secondary" onClick={onCancel} disabled={busy}>
            Abbrechen
          </button>
          <button className="btn-danger" onClick={onDelete} disabled={busy}>
            Satz löschen
          </button>
        </div>
      )}
    </div>
  );
}

export function cleanValues(ex: Exercise, d: SetValues) {
  const m = ex.measure;
  return {
    reps: m === "time" || m === "distance" ? null : d.reps,
    weight_kg: m === "weight_reps" || m === "bodyweight_plus_weight" ? (d.weight_kg ?? 0) : null,
    duration_s: m === "time" ? d.duration_s : null,
    distance_m: m === "distance" ? d.distance_m : null,
    rpe: d.rpe,
  };
}

