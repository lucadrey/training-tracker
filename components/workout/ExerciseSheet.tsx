"use client";

import { useState } from "react";
import type { Exercise } from "@/lib/types";
import { ExercisePicker } from "./ExercisePicker";

export interface SheetResult {
  setCount: number;
  skipped: boolean;
  swap: { exerciseId: string; name: string } | null;
  permanent: boolean;
}

interface Props {
  name: string;
  originalName: string;
  setCount: number;
  skipped: boolean;
  swapped: boolean;
  exercises: Exercise[];
  recentIds: string[];
  excludeIds: string[];
  onApply: (r: SheetResult) => Promise<void>;
  onClose: () => void;
}

/** Bottom sheet: change sets / swap / skip an exercise today, optionally for the plan. */
export function ExerciseSheet(props: Props) {
  const [count, setCount] = useState(props.setCount);
  const [skipped, setSkipped] = useState(props.skipped);
  const [swap, setSwap] = useState<{ exerciseId: string; name: string } | null>(null);
  const [permanent, setPermanent] = useState(false);
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState(false);

  const changed = count !== props.setCount || skipped !== props.skipped || swap != null;
  const shownName = swap?.name ?? props.name;

  async function apply() {
    setBusy(true);
    await props.onApply({ setCount: count, skipped, swap, permanent });
    setBusy(false);
  }

  if (picker)
    return (
      <ExercisePicker
        exercises={props.exercises}
        recentIds={props.recentIds}
        excludeIds={props.excludeIds}
        onPick={(e) => {
          setSwap({ exerciseId: e.id, name: e.name });
          setPicker(false);
        }}
        onCreate={() => setPicker(false)}
        onClose={() => setPicker(false)}
      />
    );

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60" onClick={props.onClose}>
      <div
        className="mx-auto flex w-full max-w-lg flex-col gap-4 rounded-t-3xl border border-line bg-surface p-4"
        style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-line" />
        <div>
          <h2 className="h2">{shownName}</h2>
          {props.swapped && !swap && <p className="text-xs text-muted">Heute statt „{props.originalName}“</p>}
          {swap && <p className="text-xs text-muted">statt „{props.name}“</p>}
        </div>

        <div className={`flex items-center justify-between ${skipped ? "opacity-40" : ""}`}>
          <span>Sätze</span>
          <div className="flex items-center gap-2">
            <button className="h-12 w-12 rounded-xl bg-surface-2 text-2xl" disabled={skipped || count <= 1} onClick={() => setCount((c) => c - 1)} aria-label="Satz weniger">
              −
            </button>
            <span className="w-8 text-center text-2xl font-bold tabular-nums">{count}</span>
            <button className="h-12 w-12 rounded-xl bg-surface-2 text-2xl" disabled={skipped || count >= 10} onClick={() => setCount((c) => c + 1)} aria-label="Satz mehr">
              +
            </button>
          </div>
        </div>

        <button className="btn-secondary" disabled={skipped} onClick={() => setPicker(true)}>
          ⇄ Übung tauschen
        </button>

        <button className={skipped ? "btn-secondary" : "btn-danger"} onClick={() => setSkipped((s) => !s)}>
          {skipped ? "↺ Doch machen" : "✕ Übung streichen"}
        </button>

        <label className="flex min-h-11 items-center gap-3 rounded-xl bg-surface-2 px-3 text-sm">
          <input type="checkbox" className="h-5 w-5" checked={permanent} onChange={(e) => setPermanent(e.target.checked)} />
          <span>
            Dauerhaft im Plan übernehmen
            <span className="block text-xs text-muted">
              {skipped ? "Übung wird aus dem Plan entfernt" : "sonst gilt die Änderung nur für heute"}
            </span>
          </span>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <button className="btn-secondary" onClick={props.onClose}>
            Abbrechen
          </button>
          <button className="btn-primary" disabled={busy || (!changed && !permanent)} onClick={apply}>
            {busy ? "…" : "Übernehmen"}
          </button>
        </div>
      </div>
    </div>
  );
}
