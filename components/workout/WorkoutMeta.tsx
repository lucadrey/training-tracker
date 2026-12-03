"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { parseDecimal, parseIntOrNull } from "@/lib/calc";
import type { Workout } from "@/lib/types";

export function WorkoutMeta({ workout }: { workout: Workout }) {
  const supabase = createClient();
  const router = useRouter();
  const [date, setDate] = useState(workout.date);
  const [duration, setDuration] = useState(workout.duration_min?.toString() ?? "");
  const [rpe, setRpe] = useState(workout.rpe?.toString().replace(".", ",") ?? "");
  const [notes, setNotes] = useState(workout.notes ?? "");
  const [status, setStatus] = useState<"idle" | "busy" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const r = parseDecimal(rpe);
    if (r != null && (r < 1 || r > 10)) return setError("RPE zwischen 1 und 10.");
    setStatus("busy");
    setError(null);
    const { error } = await supabase
      .from("workouts")
      .update({ date, duration_min: parseIntOrNull(duration), rpe: r, notes: notes.trim() || null })
      .eq("id", workout.id);
    if (error) {
      setError(error.message);
      setStatus("idle");
    } else {
      setStatus("saved");
      router.refresh();
    }
  }

  async function remove() {
    if (!confirm("Workout inkl. aller Sätze wirklich löschen?")) return;
    const { error } = await supabase.from("workouts").delete().eq("id", workout.id);
    if (error) return setError(error.message);
    router.push("/workouts");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={save} className="card flex flex-col gap-3" onChange={() => setStatus("idle")}>
        <h2 className="h2">Details</h2>
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-3">
            <label className="label" htmlFor="wdate">Datum</label>
            <input id="wdate" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="col-span-2">
            <label className="label" htmlFor="wdur">Dauer (min)</label>
            <input id="wdur" className="input" inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="wrpe">RPE</label>
            <input id="wrpe" className="input" inputMode="decimal" placeholder="1–10" value={rpe} onChange={(e) => setRpe(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="wnotes">Notiz</label>
          <textarea id="wnotes" className="input min-h-20 py-2" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <button className="btn-secondary" disabled={status === "busy"}>
          {status === "busy" ? "Speichere …" : status === "saved" ? "Gespeichert ✓" : "Details speichern"}
        </button>
        {error && <p className="text-sm text-danger">{error}</p>}
      </form>
      <button className="btn-danger" onClick={remove}>
        Workout löschen
      </button>
    </div>
  );
}
