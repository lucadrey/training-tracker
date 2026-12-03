"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { savePlan, startPlanWorkout, type PlanRow } from "@/lib/plan/store";
import { UPPER_AB } from "@/lib/plan/upperAB";
import type { Plan, PlanDay, PlanExercise } from "@/lib/plan/types";
import { slugify, today, uniqueId, validatePlan } from "@/lib/calc";
import { ExerciseEditor } from "./ExerciseEditor";

export function PlanEditor({ row }: { row: PlanRow }) {
  const router = useRouter();
  const [plan, setPlan] = useState<Plan>(() => structuredClone(row.plan));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [jsonOpen, setJsonOpen] = useState(false);
  const [jsonText, setJsonText] = useState("");

  function change(next: Plan) {
    setPlan(next);
    setDirty(true);
    setSaved(false);
  }
  const updDay = (id: string, patch: Partial<PlanDay>) =>
    change({ ...plan, days: plan.days.map((d) => (d.id === id ? { ...d, ...patch } : d)) });

  /** normalise order fields and validate */
  function prepared(p: Plan): Plan {
    return {
      ...p,
      days: p.days.map((d) => ({ ...d, exercises: d.exercises.map((e, i) => ({ ...e, order: i + 1 })) })),
    };
  }

  async function save(p: Plan = plan): Promise<boolean> {
    const { plan: valid, errors } = validatePlan(prepared(p));
    setErrors(errors);
    if (!valid) return false;
    setBusy("save");
    const { error } = await savePlan(createClient(), row.id, valid);
    setBusy(null);
    if (error) {
      setErrors([error.message]);
      return false;
    }
    setPlan(valid);
    setDirty(false);
    setSaved(true);
    router.refresh();
    return true;
  }

  async function start(dayId: string) {
    if (dirty && !(await save())) return;
    setBusy(dayId);
    try {
      const id = await startPlanWorkout(createClient(), { ...row, plan }, dayId, today(), "normal");
      router.push(`/workout/${id}`);
    } catch (e) {
      setErrors([e instanceof Error ? e.message : "Fehler"]);
      setBusy(null);
    }
  }

  function addDay() {
    const name = `Tag ${plan.days.length + 1}`;
    const id = uniqueId(slugify(name), plan.days.map((d) => d.id));
    change({ ...plan, days: [...plan.days, { id, name, exercises: [] }] });
    setOpenDay(id);
  }

  function addExercise(day: PlanDay) {
    const taken = plan.days.flatMap((d) => d.exercises.map((e) => e.id));
    const ex: PlanExercise = {
      id: uniqueId("uebung", taken),
      name: "",
      order: day.exercises.length + 1,
      superset: null,
      category: "isolation",
      loadType: "absolute",
      restSec: 60,
      sets: [
        { type: "working", reps: { min: 8, max: 12 }, load: null, technique: null },
        { type: "working", reps: { min: 8, max: 12 }, load: null, technique: null },
        { type: "working", reps: { min: 8, max: 12 }, load: null, technique: null },
      ],
    };
    updDay(day.id, { exercises: [...day.exercises, ex] });
  }

  function applyJson() {
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      setErrors(["Das ist kein gültiges JSON (Klammern / Anführungszeichen prüfen)."]);
      return;
    }
    const { plan: valid, errors } = validatePlan(parsed);
    setErrors(errors);
    if (valid) {
      // keep links to existing exercises where names match
      const links = new Map(plan.days.flatMap((d) => d.exercises).map((e) => [e.name.trim().toLowerCase(), e.exerciseId]));
      valid.days.forEach((d) => d.exercises.forEach((e) => (e.exerciseId ??= links.get(e.name.trim().toLowerCase()))));
      change(valid);
      setJsonOpen(false);
    }
  }

  const rules = plan.rules ?? {};

  return (
    <div className="flex flex-col gap-4">
      <div>
        <label className="label" htmlFor="planname">Planname</label>
        <input id="planname" className="input" value={plan.name ?? ""} onChange={(e) => change({ ...plan, name: e.target.value })} />
      </div>

      {plan.days.map((day) => {
        const open = openDay === day.id;
        return (
          <section key={day.id} className="card flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <button className="min-h-11 flex-1 text-left" onClick={() => setOpenDay(open ? null : day.id)}>
                <div className="text-lg font-semibold">{day.name}</div>
                <div className="text-xs text-muted">
                  {day.exercises.length} Übungen{day.durationMin ? ` · ca. ${day.durationMin} min` : ""} · {open ? "zuklappen" : "bearbeiten"}
                </div>
              </button>
              <button className="btn-primary min-h-11 px-3 text-sm" disabled={busy != null || day.exercises.length === 0} onClick={() => start(day.id)}>
                {busy === day.id ? "…" : "▶ Start"}
              </button>
            </div>

            {open && (
              <>
                <div className="grid grid-cols-[1fr_6rem] gap-2">
                  <div>
                    <label className="label">Name</label>
                    <input className="input" value={day.name} onChange={(e) => updDay(day.id, { name: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Dauer (min)</label>
                    <input
                      className="input"
                      inputMode="numeric"
                      value={day.durationMin ?? ""}
                      onChange={(e) => updDay(day.id, { durationMin: Number(e.target.value) || undefined })}
                    />
                  </div>
                </div>
                <div>
                  <label className="label">Allgemeines Aufwärmen (eine Zeile pro Punkt)</label>
                  <textarea
                    className="input min-h-20 py-2"
                    value={(day.warmup ?? []).join("\n")}
                    onChange={(e) => updDay(day.id, { warmup: e.target.value.split("\n").filter((l, i, a) => l.trim() || i === a.length - 1) })}
                    onBlur={(e) => updDay(day.id, { warmup: e.target.value.split("\n").map((l) => l.trim()).filter(Boolean) })}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  {day.exercises.map((ex, i) => (
                    <ExerciseEditor
                      key={ex.id}
                      ex={ex}
                      index={i}
                      count={day.exercises.length}
                      onChange={(next) => updDay(day.id, { exercises: day.exercises.map((e) => (e.id === ex.id ? next : e)) })}
                      onMove={(dir) => {
                        const list = [...day.exercises];
                        [list[i], list[i + dir]] = [list[i + dir], list[i]];
                        updDay(day.id, { exercises: list });
                      }}
                      onDelete={() => {
                        if (confirm(`„${ex.name}“ aus dem Plan entfernen? (Bisherige Sätze bleiben gespeichert.)`))
                          updDay(day.id, { exercises: day.exercises.filter((e) => e.id !== ex.id) });
                      }}
                    />
                  ))}
                  <button className="btn-secondary min-h-11" onClick={() => addExercise(day)}>
                    + Übung
                  </button>
                </div>
                <button
                  className="btn-danger min-h-10"
                  onClick={() => {
                    if (confirm(`Trainingstag „${day.name}“ löschen?`)) change({ ...plan, days: plan.days.filter((d) => d.id !== day.id) });
                  }}
                >
                  Tag löschen
                </button>
              </>
            )}
          </section>
        );
      })}

      <button className="btn-secondary" onClick={addDay}>
        + Trainingstag
      </button>

      <details className="card">
        <summary className="cursor-pointer font-semibold">Regeln</summary>
        <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
          <RuleField
            label="Deload alle … Wochen (ab)"
            value={rules.deloadEveryWeeks?.min ?? 5}
            onChange={(v) => change({ ...plan, rules: { ...rules, deloadEveryWeeks: { min: v, max: Math.max(v, rules.deloadEveryWeeks?.max ?? v) } } })}
          />
          <RuleField
            label="… spätestens nach"
            value={rules.deloadEveryWeeks?.max ?? 6}
            onChange={(v) => change({ ...plan, rules: { ...rules, deloadEveryWeeks: { min: Math.min(v, rules.deloadEveryWeeks?.min ?? v), max: v } } })}
          />
          <RuleField
            label="Steigerung Grundübung (kg)"
            value={rules.progression?.incrementCompoundKg ?? 2.5}
            decimals
            onChange={(v) =>
              change({
                ...plan,
                rules: { ...rules, progression: { type: "double", incrementIsolationKg: rules.progression?.incrementIsolationKg ?? { min: 1, max: 2 }, incrementCompoundKg: v } },
              })
            }
          />
          <RuleField
            label="Steigerung Isolation (kg)"
            value={rules.progression?.incrementIsolationKg?.max ?? 2}
            decimals
            onChange={(v) =>
              change({
                ...plan,
                rules: { ...rules, progression: { type: "double", incrementCompoundKg: rules.progression?.incrementCompoundKg ?? 2.5, incrementIsolationKg: { min: Math.min(v, rules.progression?.incrementIsolationKg?.min ?? v), max: v } } },
              })
            }
          />
        </div>
        <p className="mt-3 text-xs text-muted">
          Double Progression: Erst wenn alle Arbeitssätze das obere Ende des Wdh.-Bereichs schaffen (bzw. der Top-Satz die Ziel-Wdh.),
          schlägt die App mehr Gewicht vor. Wiedereinstieg: {(plan.reentryPhases ?? []).map((p) => `W${p.week} ${p.loadPct} %`).join(" · ") || "–"}.
        </p>
      </details>

      <details className="card" open={jsonOpen} onToggle={(e) => setJsonOpen((e.target as HTMLDetailsElement).open)}>
        <summary className="cursor-pointer font-semibold">Plan als JSON (kopieren / neuen Plan einfügen)</summary>
        <div className="mt-3 flex flex-col gap-2">
          <textarea
            className="input min-h-64 py-2 font-mono text-xs"
            spellCheck={false}
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            placeholder="Neuen Plan hier einfügen – oder „Aktuellen laden“ zum Ansehen/Kopieren"
          />
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-secondary" onClick={() => setJsonText(JSON.stringify(prepared(plan), null, 2))}>
              Aktuellen laden
            </button>
            <button className="btn-primary" onClick={applyJson}>
              Übernehmen
            </button>
          </div>
          <button
            className="text-sm text-muted underline"
            onClick={() => {
              if (confirm("Plan auf „Upper A/B“ (Original) zurücksetzen? Deine Änderungen am Plan gehen verloren, Trainingsdaten bleiben.")) {
                change(structuredClone(UPPER_AB));
              }
            }}
          >
            Auf Originalplan zurücksetzen
          </button>
        </div>
      </details>

      {errors.length > 0 && (
        <ul className="card border-danger/50 text-sm text-danger">
          {errors.map((e) => (
            <li key={e}>• {e}</li>
          ))}
        </ul>
      )}

      {(dirty || saved) && (
        <div className="sticky z-30" style={{ bottom: "calc(4.75rem + env(safe-area-inset-bottom))" }}>
          <button className="btn-primary w-full shadow-lg" disabled={!dirty || busy != null} onClick={() => save()}>
            {busy === "save" ? "Speichere …" : dirty ? "Plan speichern" : "Gespeichert ✓"}
          </button>
        </div>
      )}
    </div>
  );
}

function RuleField({ label, value, onChange, decimals = false }: { label: string; value: number; onChange: (v: number) => void; decimals?: boolean }) {
  const [text, setText] = useState(String(value).replace(".", ","));
  return (
    <label className="flex flex-col gap-1">
      <span className="text-muted">{label}</span>
      <input
        className="input"
        inputMode={decimals ? "decimal" : "numeric"}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const n = Number(e.target.value.replace(",", "."));
          if (Number.isFinite(n) && n > 0) onChange(n);
        }}
      />
    </label>
  );
}
