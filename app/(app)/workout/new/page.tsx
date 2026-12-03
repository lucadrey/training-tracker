"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { WORKOUT_TYPE_ICON, WORKOUT_TYPE_LABEL } from "@/lib/labels";
import { today } from "@/lib/calc";
import type { WorkoutType } from "@/lib/types";

const TYPES: WorkoutType[] = ["strength", "run", "plyo", "other"];

export default function NewWorkoutPage() {
  const router = useRouter();
  const [date, setDate] = useState(today());
  const [busy, setBusy] = useState<WorkoutType | null>(null);
  const [error, setError] = useState<string | null>(null);
  const auto = useRef(false);

  // /workout/new?type=run → create directly (quick entry from dashboard / runs page)
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("type") as WorkoutType | null;
    if (t && TYPES.includes(t) && !auto.current) {
      auto.current = true;
      void start(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function start(type: WorkoutType) {
    setBusy(type);
    setError(null);
    const supabase = createClient();
    const { data, error } = await supabase.from("workouts").insert({ type, date }).select("id").single();
    if (error || !data) {
      setError(error?.message ?? "Fehler beim Anlegen");
      setBusy(null);
      return;
    }
    router.push(`/workout/${data.id}`);
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="h1">Workout starten</h1>
      <div>
        <label className="label" htmlFor="date">Datum</label>
        <input id="date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        {TYPES.map((t) => (
          <button
            key={t}
            onClick={() => start(t)}
            disabled={busy != null}
            className="card flex min-h-32 flex-col items-center justify-center gap-2 text-lg font-semibold active:bg-surface-2 disabled:opacity-50"
          >
            <span className="text-4xl">{WORKOUT_TYPE_ICON[t]}</span>
            {busy === t ? "…" : WORKOUT_TYPE_LABEL[t]}
          </button>
        ))}
      </div>
      {error && <p className="text-danger">{error}</p>}
    </div>
  );
}
