"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { SET_COLUMNS, getLastSessionSets, normalizeSet } from "@/lib/queries";
import { EMPTY_SET, prefillNextSet, type SetValues } from "@/lib/calc";
import type { Exercise, WorkoutSet } from "@/lib/types";
import { formatDateDe } from "@/lib/labels";
import { SetEditor, cleanValues } from "./SetEditor";
import { ExercisePicker } from "./ExercisePicker";
import { formatSet } from "./format";

interface Props {
  workoutId: string;
  initialSets: WorkoutSet[];
  exercises: Exercise[];
  recentIds: string[];
  bodyWeightKg: number | null;
}

type LastSession = { date: string; sets: WorkoutSet[] } | null;

export function StrengthLogger({ workoutId, initialSets, exercises: initialExercises, recentIds, bodyWeightKg }: Props) {
  const supabase = createClient();
  const [exercises, setExercises] = useState(initialExercises);
  const [sets, setSets] = useState<WorkoutSet[]>(initialSets);
  const [order, setOrder] = useState<string[]>(() => uniq(initialSets.map((s) => s.exercise_id)));
  const [active, setActive] = useState<string | null>(order[order.length - 1] ?? null);
  const [last, setLast] = useState<Record<string, LastSession>>({});
  const [draft, setDraft] = useState<SetValues>(EMPTY_SET);
  const [editing, setEditing] = useState<string | null>(null);
  const [picker, setPicker] = useState(order.length === 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const exById = useCallback((id: string) => exercises.find((e) => e.id === id), [exercises]);
  const setsOf = useCallback(
    (exId: string) => sets.filter((s) => s.exercise_id === exId).sort((a, b) => a.set_index - b.set_index),
    [sets],
  );

  // load "last time" for the active exercise
  useEffect(() => {
    if (!active || active in last) return;
    getLastSessionSets(supabase, active, workoutId).then((res) => setLast((l) => ({ ...l, [active]: res })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  // pre-fill the next set whenever context changes
  useEffect(() => {
    if (!active || editing) return;
    setDraft(prefillNextSet(last[active]?.sets ?? [], setsOf(active)));
  }, [active, last, sets, editing, setsOf]);

  async function saveSet() {
    if (!active) return;
    const ex = exById(active);
    if (!ex) return;
    setBusy(true);
    setError(null);
    const values = cleanValues(ex, draft);

    if (editing) {
      const { data, error } = await supabase.from("sets").update(values).eq("id", editing).select(SET_COLUMNS).single();
      if (error || !data) setError(error?.message ?? "Fehler");
      else {
        setSets((prev) => prev.map((s) => (s.id === editing ? normalizeSet(data) : s)));
        setEditing(null);
      }
    } else {
      const current = setsOf(active);
      const set_index = current.length ? current[current.length - 1].set_index + 1 : 0;
      const { data, error } = await supabase
        .from("sets")
        .insert({ workout_id: workoutId, exercise_id: active, set_index, ...values })
        .select(SET_COLUMNS)
        .single();
      if (error || !data) setError(error?.message ?? "Fehler");
      else setSets((prev) => [...prev, normalizeSet(data)]);
    }
    setBusy(false);
  }

  async function deleteSet(id: string) {
    setBusy(true);
    const { error } = await supabase.from("sets").delete().eq("id", id);
    setBusy(false);
    if (error) return setError(error.message);
    setSets((prev) => prev.filter((s) => s.id !== id));
    setEditing(null);
  }

  function startEdit(s: WorkoutSet) {
    setActive(s.exercise_id);
    setEditing(s.id);
    setDraft({ reps: s.reps, weight_kg: s.weight_kg, duration_s: s.duration_s, distance_m: s.distance_m, rpe: s.rpe });
  }

  function addExercise(ex: Exercise) {
    setOrder((o) => (o.includes(ex.id) ? o : [...o, ex.id]));
    setActive(ex.id);
    setEditing(null);
    setPicker(false);
  }

  async function createExercise(name: string) {
    const { data, error } = await supabase
      .from("exercises")
      .insert({ name, category: "other", measure: "weight_reps" })
      .select("id, name, category, measure, archived")
      .single();
    if (error || !data) return setError(error?.message ?? "Fehler");
    setExercises((prev) => [...prev, data as Exercise]);
    addExercise(data as Exercise);
  }

  return (
    <div className="flex flex-col gap-3">
      {order.map((exId) => {
        const ex = exById(exId);
        if (!ex) return null;
        const exSets = setsOf(exId);
        const isActive = active === exId;
        const lastSession = last[exId];
        return (
          <section key={exId} className={`card flex flex-col gap-3 ${isActive ? "border-accent/60" : ""}`}>
            <button
              className="flex items-center justify-between text-left"
              onClick={() => {
                setActive(exId);
                setEditing(null);
              }}
            >
              <span className="text-lg font-semibold">{ex.name}</span>
              <span className="text-sm text-muted">{exSets.length} Sätze</span>
            </button>

            {isActive && lastSession && (
              <p className="text-xs text-muted">
                Letztes Mal ({formatDateDe(lastSession.date)}):{" "}
                {lastSession.sets.map((s) => formatSet(ex.measure, s)).join(" · ")}
              </p>
            )}

            {exSets.length > 0 && (
              <ol className="flex flex-wrap gap-1.5">
                {exSets.map((s, i) => (
                  <li key={s.id}>
                    <button
                      onClick={() => startEdit(s)}
                      className={`min-h-10 rounded-lg px-3 text-sm tabular-nums ${
                        editing === s.id ? "bg-accent text-accent-fg" : "bg-surface-2"
                      }`}
                    >
                      <span className="text-muted">{i + 1}.</span> {formatSet(ex.measure, s)}
                    </button>
                  </li>
                ))}
              </ol>
            )}

            {isActive && (
              <SetEditor
                exercise={ex}
                draft={draft}
                setDraft={setDraft}
                bodyWeightKg={bodyWeightKg}
                editing={editing != null}
                busy={busy}
                onSave={saveSet}
                onDelete={() => editing && deleteSet(editing)}
                onCancel={() => setEditing(null)}
              />
            )}
          </section>
        );
      })}

      <button className="btn-secondary min-h-14" onClick={() => setPicker(true)}>
        + Übung hinzufügen
      </button>

      {error && <p className="text-sm text-danger">{error}</p>}

      {picker && (
        <ExercisePicker
          exercises={exercises}
          recentIds={recentIds}
          excludeIds={order}
          onPick={addExercise}
          onCreate={createExercise}
          onClose={() => setPicker(false)}
        />
      )}
    </div>
  );
}

function uniq<T>(arr: T[]): T[] {
  return [...new Set(arr)];
}
