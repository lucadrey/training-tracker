"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { CATEGORY_LABEL, MEASURE_LABEL } from "@/lib/labels";
import type { Exercise, ExerciseCategory, Measure } from "@/lib/types";

const CATEGORIES = Object.keys(CATEGORY_LABEL) as ExerciseCategory[];
const MEASURES = Object.keys(MEASURE_LABEL) as Measure[];

type Draft = { id?: string; name: string; category: ExerciseCategory; measure: Measure; archived: boolean };
const EMPTY: Draft = { name: "", category: "push", measure: "weight_reps", archived: false };

export function ExerciseManager({ exercises }: { exercises: Exercise[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft || !draft.name.trim()) return;
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const row = { name: draft.name.trim(), category: draft.category, measure: draft.measure, archived: draft.archived };
    const { error } = draft.id
      ? await supabase.from("exercises").update(row).eq("id", draft.id)
      : await supabase.from("exercises").insert(row);
    setBusy(false);
    if (error) {
      setError(error.code === "23505" ? "Eine Übung mit diesem Namen gibt es schon." : error.message);
      return;
    }
    setDraft(null);
    router.refresh();
  }

  const visible = exercises.filter((e) => showArchived || !e.archived);
  const grouped = CATEGORIES.map((c) => [c, visible.filter((e) => e.category === c)] as const).filter(([, l]) => l.length);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="h1">Übungen</h1>
        <button className="btn-primary" onClick={() => setDraft({ ...EMPTY })}>
          + Neu
        </button>
      </div>

      {draft && (
        <form onSubmit={save} className="card flex flex-col gap-3 border-accent/60">
          <h2 className="h2">{draft.id ? "Übung bearbeiten" : "Neue Übung"}</h2>
          <div>
            <label className="label" htmlFor="exname">Name</label>
            <input id="exname" className="input" autoFocus value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="excat">Kategorie</label>
            <select id="excat" className="input" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as ExerciseCategory })}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="exmeasure">Messart</label>
            <select id="exmeasure" className="input" value={draft.measure} onChange={(e) => setDraft({ ...draft, measure: e.target.value as Measure })}>
              {MEASURES.map((m) => (
                <option key={m} value={m}>{MEASURE_LABEL[m]}</option>
              ))}
            </select>
            {draft.measure === "bodyweight_plus_weight" && (
              <p className="mt-1 text-xs text-muted">Du trägst das Zusatzgewicht ein; fürs e1RM wird dein Körpergewicht addiert.</p>
            )}
          </div>
          {draft.id && (
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" className="h-5 w-5 accent-[var(--color-accent)]" checked={draft.archived} onChange={(e) => setDraft({ ...draft, archived: e.target.checked })} />
              Archiviert (in der Auswahl ausgeblendet, Verlauf bleibt)
            </label>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn-secondary" onClick={() => setDraft(null)}>Abbrechen</button>
            <button className="btn-primary" disabled={busy || !draft.name.trim()}>Speichern</button>
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
        </form>
      )}

      {grouped.map(([cat, list]) => (
        <section key={cat} className="flex flex-col gap-1.5">
          <h2 className="text-xs uppercase tracking-wide text-muted">{CATEGORY_LABEL[cat]}</h2>
          {list.map((e) => (
            <div key={e.id} className="flex items-stretch gap-1.5">
              <Link href={`/exercises/${e.id}`} className="flex min-h-14 flex-1 flex-col justify-center rounded-xl bg-surface px-4 active:bg-surface-2">
                <span className={`font-medium ${e.archived ? "text-muted line-through" : ""}`}>{e.name}</span>
                <span className="text-xs text-muted">{MEASURE_LABEL[e.measure]}</span>
              </Link>
              <button
                className="w-14 rounded-xl bg-surface text-muted active:bg-surface-2"
                aria-label={`${e.name} bearbeiten`}
                onClick={() => setDraft({ id: e.id, name: e.name, category: e.category, measure: e.measure, archived: e.archived })}
              >
                ✎
              </button>
            </div>
          ))}
        </section>
      ))}

      {exercises.some((e) => e.archived) && (
        <button className="text-sm text-muted underline" onClick={() => setShowArchived((s) => !s)}>
          {showArchived ? "Archivierte ausblenden" : "Archivierte anzeigen"}
        </button>
      )}
    </div>
  );
}
