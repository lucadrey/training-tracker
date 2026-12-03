"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SET_COLUMNS, normalizeSet } from "@/lib/queries";
import {
  EMPTY_SET,
  nextExerciseId,
  prefillNextSet,
  removePlanExercise,
  setPlanSetCount,
  swapPlanExercise,
  type DayOverrides,
  type ExerciseTargets,
  type SetTarget,
  type SetValues,
} from "@/lib/calc";
import { savePlan } from "@/lib/plan/store";
import type { Plan } from "@/lib/plan/types";
import { ExerciseSheet, type SheetResult } from "./ExerciseSheet";
import type { Exercise, WorkoutSet } from "@/lib/types";
import type { LoadType, PlanMode, PlanSet, Range, WarmupSet } from "@/lib/plan/types";
import {
  PLAN_MODE_LABEL,
  SET_TYPE_LABEL,
  formatNumber,
  formatRest,
  techniqueText,
} from "@/lib/labels";
import { SetEditor, cleanValues } from "./SetEditor";
import { ExercisePicker } from "./ExercisePicker";
import { RestTimer } from "./RestTimer";
import { formatSet } from "./format";

export interface PlanItem {
  /** plan exercise id */
  key: string;
  exercise: Exercise;
  superset: string | null;
  category: string;
  loadType: LoadType;
  perSide: boolean;
  optional: boolean;
  note: string | null;
  rest: Range | null;
  warmupSets: WarmupSet[];
  /** plan set details for technique text (drop %, myo rounds …) by set index */
  planSets: PlanSet[];
  targets: ExerciseTargets;
  /** struck for today */
  skipped: boolean;
  /** replaced by another exercise today */
  swapped: boolean;
  originalName: string;
}

interface Props {
  workoutId: string;
  dayName: string;
  mode: PlanMode;
  modes: PlanMode[];
  overrides: DayOverrides;
  planId: string;
  dayId: string;
  warmup: string[];
  items: PlanItem[];
  initialSets: WorkoutSet[];
  allExercises: Exercise[];
  recentIds: string[];
  bodyWeightKg: number | null;
}

export function loadText(loadType: LoadType, load: number | null): string {
  if (load == null) return "Gewicht wählen";
  if (loadType === "added") return load > 0 ? `+${formatNumber(load, 2)} kg` : "KG";
  if (loadType === "bodyweight" || (loadType === "bodyweight_or_absolute" && load === 0)) return "KG";
  return `${formatNumber(load, 2)} kg`;
}

function targetText(t: SetTarget, loadType: LoadType): string {
  const reps = t.amrap ? "max. Wdh." : t.reps ? `${t.reps.min}${t.reps.max !== t.reps.min ? `–${t.reps.max}` : ""} Wdh.` : "";
  const load = loadType === "bodyweight" ? "" : ` @ ${loadText(loadType, t.load)}`;
  return `${reps}${load}`;
}

/** Pre-fill for the n-th set of a plan exercise. */
function draftFor(item: PlanItem, today: WorkoutSet[]): SetValues {
  const n = today.length;
  const t = item.targets.sets[n];
  const prev = today[today.length - 1];
  if (!t) return prefillNextSet([], today);
  let reps: number | null;
  if (t.amrap) reps = t.lastReps ?? prev?.reps ?? null;
  else if (t.reps) {
    if (t.progressed) reps = t.reps.min;
    else if (t.lastReps != null) reps = Math.min(t.reps.max, Math.max(t.reps.min, t.lastReps + 1));
    else reps = t.reps.max;
  } else reps = prev?.reps ?? null;
  const weight = t.load ?? prev?.weight_kg ?? null;
  return { ...EMPTY_SET, reps, weight_kg: weight };
}

export function PlanLogger(props: Props) {
  const { workoutId, items, bodyWeightKg } = props;
  const supabase = createClient();
  const router = useRouter();
  const [sets, setSets] = useState<WorkoutSet[]>(props.initialSets);
  const [extras, setExtras] = useState<Exercise[]>(() => {
    const planIds = new Set(items.map((i) => i.exercise.id));
    const ids = [...new Set(props.initialSets.map((s) => s.exercise_id))].filter((id) => !planIds.has(id));
    return ids.map((id) => props.allExercises.find((e) => e.id === id)).filter((e): e is Exercise => !!e);
  });
  const setsOf = useCallback(
    (exerciseId: string) => sets.filter((s) => s.exercise_id === exerciseId).sort((a, b) => a.set_index - b.set_index),
    [sets],
  );

  const firstOpen =
    items.find((i) => !i.skipped && setsOf(i.exercise.id).length < i.targets.sets.length)?.key ?? items[0]?.key ?? null;
  const [active, setActive] = useState<string | null>(firstOpen);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<SetValues>(EMPTY_SET);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rest, setRest] = useState<{ seconds: number; at: number } | null>(null);
  const [warmDone, setWarmDone] = useState<Record<string, boolean>>({});
  const [picker, setPicker] = useState(false);
  const [modeBusy, setModeBusy] = useState(false);

  // a "key" is either a plan exercise id or "x:<exerciseId>" for extra exercises
  const activeItem = items.find((i) => i.key === active) ?? null;
  const activeExtra = active?.startsWith("x:") ? extras.find((e) => `x:${e.id}` === active) ?? null : null;
  const activeExercise = activeItem?.exercise ?? activeExtra ?? null;

  useEffect(() => {
    if (editing || !activeExercise) return;
    const today = setsOf(activeExercise.id);
    setDraft(activeItem ? draftFor(activeItem, today) : prefillNextSet([], today));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, sets, editing, items]);

  const progress = useMemo(
    () =>
      items.map((i) => {
        const done = setsOf(i.exercise.id).length;
        // skipped exercises count as finished (no target)
        return { key: i.key, superset: i.superset, target: i.skipped ? 0 : i.targets.sets.length, done, optional: i.optional };
      }),
    [items, setsOf],
  );
  const totalTarget = progress.filter((p) => !p.optional).reduce((s, p) => s + p.target, 0);
  const totalDone = progress.filter((p) => !p.optional).reduce((s, p) => s + Math.min(p.done, p.target), 0);
  const [sheet, setSheet] = useState<string | null>(null);
  const sheetItem = items.find((i) => i.key === sheet) ?? null;

  async function applySheet(item: PlanItem, r: SheetResult) {
    setError(null);
    const ov: DayOverrides = structuredClone(props.overrides ?? {});
    const skipped = new Set(ov.skipped ?? []);
    if (r.skipped) skipped.add(item.key);
    else skipped.delete(item.key);
    ov.skipped = [...skipped];
    if (r.setCount !== item.targets.sets.length) ov.setCounts = { ...(ov.setCounts ?? {}), [item.key]: r.setCount };
    if (r.swap) ov.swaps = { ...(ov.swaps ?? {}), [item.key]: r.swap };

    if (r.permanent) {
      const { data, error } = await supabase.from("training_plans").select("plan").eq("id", props.planId).single();
      if (error || !data) return setError(error?.message ?? "Plan nicht gefunden");
      let plan = data.plan as Plan;
      if (r.skipped) plan = removePlanExercise(plan, props.dayId, item.key);
      else {
        if (r.setCount !== item.targets.sets.length || ov.setCounts?.[item.key] != null)
          plan = setPlanSetCount(plan, props.dayId, item.key, r.setCount);
        if (r.swap) plan = swapPlanExercise(plan, props.dayId, item.key, r.swap);
      }
      const res = await savePlan(supabase, props.planId, plan);
      if (res.error) return setError(res.error.message);
      // the plan now carries the change itself – today's override for it is no longer needed
      if (!r.skipped) {
        if (ov.setCounts) delete ov.setCounts[item.key];
        if (ov.swaps) delete ov.swaps[item.key];
      }
    }

    const { error } = await supabase.from("workouts").update({ plan_overrides: ov }).eq("id", workoutId);
    if (error) return setError(error.message);
    setSheet(null);
    if (active === item.key && r.skipped) setActive(nextExerciseId(progress.map((p) => (p.key === item.key ? { ...p, target: 0 } : p)), item.key));
    router.refresh();
  }
  const allDone = totalDone >= totalTarget && totalTarget > 0;

  async function saveSet() {
    if (!activeExercise) return;
    setBusy(true);
    setError(null);
    const values = cleanValues(activeExercise, draft);

    if (editing) {
      const { data, error } = await supabase.from("sets").update(values).eq("id", editing).select(SET_COLUMNS).single();
      if (error || !data) setError(error?.message ?? "Fehler");
      else {
        setSets((prev) => prev.map((s) => (s.id === editing ? normalizeSet(data) : s)));
        setEditing(null);
      }
      setBusy(false);
      return;
    }

    const today = setsOf(activeExercise.id);
    const target = activeItem?.targets.sets[today.length];
    const set_index = today.length ? today[today.length - 1].set_index + 1 : 0;
    const { data, error } = await supabase
      .from("sets")
      .insert({
        workout_id: workoutId,
        exercise_id: activeExercise.id,
        set_index,
        set_type: target?.type ?? "working",
        technique: target?.technique ?? null,
        ...values,
      })
      .select(SET_COLUMNS)
      .single();
    setBusy(false);
    if (error || !data) return setError(error?.message ?? "Fehler");
    const saved = normalizeSet(data);
    setSets((prev) => [...prev, saved]);

    if (activeItem) {
      const restSec = activeItem.rest?.min ?? 0;
      if (restSec > 0) setRest({ seconds: restSec, at: Date.now() });
      const updated = progress.map((p) => (p.key === activeItem.key ? { ...p, done: p.done + 1 } : p));
      const next = nextExerciseId(updated, activeItem.key);
      if (next) setActive(next);
    }
  }

  async function deleteSet(id: string) {
    setBusy(true);
    const { error } = await supabase.from("sets").delete().eq("id", id);
    setBusy(false);
    if (error) return setError(error.message);
    setSets((prev) => prev.filter((s) => s.id !== id));
    setEditing(null);
  }

  function startEdit(key: string, s: WorkoutSet) {
    setActive(key);
    setEditing(s.id);
    setDraft({ reps: s.reps, weight_kg: s.weight_kg, duration_s: s.duration_s, distance_m: s.distance_m, rpe: s.rpe });
  }

  async function changeMode(mode: PlanMode) {
    if (mode === props.mode) return;
    setModeBusy(true);
    const { error } = await supabase.from("workouts").update({ plan_mode: mode }).eq("id", workoutId);
    setModeBusy(false);
    if (error) return setError(error.message);
    router.refresh();
  }

  async function createExercise(name: string) {
    const { data, error } = await supabase
      .from("exercises")
      .insert({ name, category: "other", measure: "weight_reps" })
      .select("id, name, category, measure, archived")
      .single();
    if (error || !data) return setError(error?.message ?? "Fehler");
    addExtra(data as Exercise);
  }

  function addExtra(ex: Exercise) {
    setExtras((prev) => (prev.some((e) => e.id === ex.id) ? prev : [...prev, ex]));
    setActive(`x:${ex.id}`);
    setEditing(null);
    setPicker(false);
  }

  const editor = activeExercise && (
    <SetEditor
      exercise={activeExercise}
      draft={draft}
      setDraft={setDraft}
      bodyWeightKg={bodyWeightKg}
      editing={editing != null}
      busy={busy}
      onSave={saveSet}
      onDelete={() => editing && deleteSet(editing)}
      onCancel={() => setEditing(null)}
      saveLabel={
        activeItem && setsOf(activeItem.exercise.id).length >= activeItem.targets.sets.length
          ? "+ Zusatzsatz speichern"
          : undefined
      }
    />
  );

  return (
    <div className="flex flex-col gap-3">
      {/* mode */}
      <div className="flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Modus">
        {props.modes.map((m) => (
          <button
            key={m}
            disabled={modeBusy}
            onClick={() => changeMode(m)}
            className={`min-h-9 shrink-0 rounded-full border px-3 text-xs ${
              props.mode === m ? "border-accent bg-accent font-semibold text-accent-fg" : "border-line bg-surface text-muted"
            }`}
          >
            {PLAN_MODE_LABEL[m]}
          </button>
        ))}
      </div>

      {/* progress */}
      <div className="flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${totalTarget ? (totalDone / totalTarget) * 100 : 0}%` }} />
        </div>
        <span className="text-xs tabular-nums text-muted">
          {totalDone}/{totalTarget} Sätze
        </span>
      </div>

      {props.warmup.length > 0 && (
        <details className="card py-3">
          <summary className="cursor-pointer text-sm font-semibold">Allgemeines Aufwärmen</summary>
          <ul className="mt-2 flex flex-col gap-1">
            {props.warmup.map((w) => (
              <li key={w}>
                <button
                  className={`flex min-h-10 w-full items-center gap-2 text-left text-sm ${warmDone[w] ? "text-muted line-through" : ""}`}
                  onClick={() => setWarmDone((d) => ({ ...d, [w]: !d[w] }))}
                >
                  <span className="w-5">{warmDone[w] ? "✓" : "○"}</span> {w}
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {items.map((item, idx) => {
        const today = setsOf(item.exercise.id);
        const isActive = active === item.key;
        const done = !item.skipped && today.length >= item.targets.sets.length;
        const restText = formatRest(item.rest);
        return (
          <section
            key={item.key}
            className={`card flex flex-col gap-2 ${isActive && !item.skipped ? "border-accent/60" : ""} ${(done && !isActive) || item.skipped ? "opacity-70" : ""}`}
          >
            <div className="flex items-start gap-1">
            <button
              className="flex flex-1 items-start justify-between gap-2 text-left"
              onClick={() => {
                if (item.skipped) return setSheet(item.key);
                setActive(item.key);
                setEditing(null);
              }}
            >
              <span>
                <span className={`text-lg font-semibold ${item.skipped ? "text-muted line-through" : ""}`}>
                  {idx + 1}. {item.exercise.name}
                </span>
                <span className={`mt-0.5 flex flex-wrap gap-1 ${item.skipped ? "hidden" : ""}`}>
                  {item.superset && <Badge>Supersatz {item.superset}</Badge>}
                  {item.perSide && <Badge>pro Seite</Badge>}
                  {item.optional && <Badge>optional</Badge>}
                </span>
              </span>
              <span className={`shrink-0 pt-1 text-sm tabular-nums ${done ? "text-accent" : "text-muted"}`}>
                {item.skipped ? "gestrichen" : `${done ? "✓ " : ""}${Math.min(today.length, item.targets.sets.length)}/${item.targets.sets.length}`}
              </span>
            </button>
            <button
              className="-mr-2 -mt-1 h-11 w-11 shrink-0 rounded-lg text-xl text-muted active:bg-surface-2"
              aria-label={`${item.exercise.name} anpassen`}
              onClick={() => setSheet(item.key)}
            >
              ⋯
            </button>
            </div>
            {item.swapped && <p className="-mt-1 text-xs text-muted">heute statt „{item.originalName}“</p>}

            {!item.skipped && isActive && (
              <p className="text-xs text-muted">
                {[
                  restText && `Pause ${restText}`,
                  item.targets.rir && `RIR ${item.targets.rir.min}–${item.targets.rir.max}`,
                  item.targets.failureAllowed ? "Muskelversagen erlaubt" : "kein Muskelversagen",
                ]
                  .filter(Boolean)
                  .join(" · ")}
                {item.note ? ` · ${item.note}` : ""}
              </p>
            )}

            {!item.skipped && isActive && item.warmupSets.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-xs text-muted">Aufwärmen:</span>
                {item.warmupSets.map((w, i) => {
                  const k = `${item.key}:${i}`;
                  return (
                    <button
                      key={k}
                      onClick={() => setWarmDone((d) => ({ ...d, [k]: !d[k] }))}
                      className={`min-h-9 rounded-lg px-2.5 text-xs tabular-nums ${warmDone[k] ? "bg-surface-2 text-muted line-through" : "bg-surface-2"}`}
                    >
                      {w.reps} × {loadText(item.loadType, w.load)}
                    </button>
                  );
                })}
              </div>
            )}

            {!item.skipped && (
            <ol className="flex flex-col gap-1">
              {item.targets.sets.map((t, i) => {
                const logged = today[i];
                const tech = techniqueText(t.technique, item.planSets[i]);
                const isNext = isActive && !editing && i === today.length;
                return (
                  <li key={i}>
                    <button
                      disabled={!logged}
                      onClick={() => logged && startEdit(item.key, logged)}
                      className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm ${
                        editing && logged?.id === editing
                          ? "bg-accent text-accent-fg"
                          : isNext
                            ? "bg-surface-2 ring-1 ring-accent/60"
                            : "bg-surface-2"
                      }`}
                    >
                      <span className="w-4 text-muted">{logged ? "✓" : i + 1}</span>
                      <span className="flex-1">
                        <span className="text-xs text-muted">{SET_TYPE_LABEL[t.type]} </span>
                        {logged ? (
                          <span className="font-semibold tabular-nums">{formatSet(item.exercise.measure, logged)}</span>
                        ) : (
                          <span className="tabular-nums">
                            {targetText(t, item.loadType)}
                            {t.progressed && <span className="text-accent"> ↑</span>}
                          </span>
                        )}
                        {tech && <span className="ml-1 rounded bg-black/20 px-1.5 py-0.5 text-[11px]">{tech}</span>}
                        {!logged && t.amrap && t.lastReps != null && (
                          <span className="text-xs text-muted"> · letztes Mal {t.lastReps}</span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
              {today.slice(item.targets.sets.length).map((s) => (
                <li key={s.id}>
                  <button
                    onClick={() => startEdit(item.key, s)}
                    className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm ${
                      editing === s.id ? "bg-accent text-accent-fg" : "bg-surface-2"
                    }`}
                  >
                    <span className="w-4 text-muted">+</span>
                    <span className="font-semibold tabular-nums">{formatSet(item.exercise.measure, s)}</span>
                  </button>
                </li>
              ))}
            </ol>
            )}

            {!item.skipped && isActive && editor}
          </section>
        );
      })}

      {extras.map((ex) => {
        const key = `x:${ex.id}`;
        const today = setsOf(ex.id);
        const isActive = active === key;
        return (
          <section key={key} className={`card flex flex-col gap-2 ${isActive ? "border-accent/60" : ""}`}>
            <button className="flex items-center justify-between text-left" onClick={() => setActive(key)}>
              <span className="text-lg font-semibold">{ex.name}</span>
              <Badge>Zusatz</Badge>
            </button>
            {today.length > 0 && (
              <ol className="flex flex-wrap gap-1.5">
                {today.map((s, i) => (
                  <li key={s.id}>
                    <button
                      onClick={() => startEdit(key, s)}
                      className={`min-h-10 rounded-lg px-3 text-sm tabular-nums ${editing === s.id ? "bg-accent text-accent-fg" : "bg-surface-2"}`}
                    >
                      <span className="text-muted">{i + 1}.</span> {formatSet(ex.measure, s)}
                    </button>
                  </li>
                ))}
              </ol>
            )}
            {isActive && editor}
          </section>
        );
      })}

      <button className="btn-secondary min-h-12" onClick={() => setPicker(true)}>
        + Zusätzliche Übung
      </button>

      {allDone && (
        <div className="card border-accent/60 text-center">
          <p className="text-lg font-semibold">Alle Sätze erledigt 💪</p>
          <p className="text-sm text-muted">Trag unten noch Dauer und Gefühl ein, dann „Fertig“.</p>
        </div>
      )}

      {error && <p className="text-sm text-danger">{error}</p>}

      {rest && <RestTimer seconds={rest.seconds} startedAt={rest.at} onDone={() => setRest(null)} />}

      {sheetItem && (
        <ExerciseSheet
          key={sheetItem.key}
          name={sheetItem.exercise.name}
          originalName={sheetItem.originalName}
          setCount={sheetItem.targets.sets.length}
          skipped={sheetItem.skipped}
          swapped={sheetItem.swapped}
          exercises={props.allExercises.filter((e) => !e.archived)}
          recentIds={props.recentIds}
          excludeIds={items.map((i) => i.exercise.id)}
          onApply={(r) => applySheet(sheetItem, r)}
          onClose={() => setSheet(null)}
        />
      )}

      {picker && (
        <ExercisePicker
          exercises={props.allExercises.filter((e) => !e.archived)}
          recentIds={props.recentIds}
          excludeIds={[...items.map((i) => i.exercise.id), ...extras.map((e) => e.id)]}
          onPick={addExtra}
          onCreate={createExercise}
          onClose={() => setPicker(false)}
        />
      )}
    </div>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return <span className="rounded-md border border-line px-1.5 py-0.5 text-[11px] font-normal text-muted">{children}</span>;
}
