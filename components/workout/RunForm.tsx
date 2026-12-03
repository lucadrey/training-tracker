"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { efficiency, formatDuration, formatPace, pace, parseDecimal, parseDuration, parseIntOrNull, zoneFor } from "@/lib/calc";
import { RUN_TYPE_LABEL, formatNumber } from "@/lib/labels";
import type { Run, RunType } from "@/lib/types";

const RUN_TYPES: RunType[] = ["easy", "long", "interval_4x4", "tempo", "race", "other"];

export function RunForm({ workoutId, initial, hrMax }: { workoutId: string; initial: Run | null; hrMax: number | null }) {
  const supabase = createClient();
  const [distance, setDistance] = useState(initial ? String(initial.distance_km).replace(".", ",") : "");
  const [duration, setDuration] = useState(initial ? formatDuration(initial.duration_s) : "");
  const [avgHr, setAvgHr] = useState(initial?.avg_hr?.toString() ?? "");
  const [maxHr, setMaxHr] = useState(initial?.max_hr?.toString() ?? "");
  const [runType, setRunType] = useState<RunType>(initial?.run_type ?? "easy");
  const [status, setStatus] = useState<"idle" | "busy" | "saved" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  const km = parseDecimal(distance);
  const secs = parseDuration(duration);
  const avg = parseIntOrNull(avgHr);
  const max = parseIntOrNull(maxHr);
  const p = km && secs ? pace(km, secs) : null;
  const eff = km && secs && avg ? efficiency(km, secs, avg) : null;
  const zone = avg && hrMax ? zoneFor(avg, hrMax) : null;
  const valid = km != null && km > 0 && secs != null && secs > 0;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setStatus("busy");
    setError(null);
    const { error } = await supabase.from("runs").upsert({
      workout_id: workoutId,
      distance_km: km,
      duration_s: secs,
      avg_hr: avg,
      max_hr: max,
      run_type: runType,
    });
    if (error) {
      setError(error.message);
      setStatus("error");
    } else setStatus("saved");
  }

  const touch = () => status === "saved" && setStatus("idle");

  return (
    <form onSubmit={save} className="card flex flex-col gap-4" onChange={touch}>
      <div>
        <span className="label">Lauftyp</span>
        <div className="grid grid-cols-3 gap-1.5">
          {RUN_TYPES.map((t) => (
            <button
              type="button"
              key={t}
              onClick={() => {
                setRunType(t);
                touch();
              }}
              className={`min-h-11 rounded-lg text-sm ${runType === t ? "bg-accent font-semibold text-accent-fg" : "bg-surface-2"}`}
            >
              {RUN_TYPE_LABEL[t]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="dist">Distanz (km)</label>
          <input id="dist" className="input text-lg" inputMode="decimal" placeholder="10,0" value={distance} onChange={(e) => setDistance(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="dur">Dauer (h:mm:ss)</label>
          <input id="dur" className="input text-lg" inputMode="numeric" placeholder="52:30" value={duration} onChange={(e) => setDuration(e.target.value.replace(/[.,]/g, ":"))} />
        </div>
        <div>
          <label className="label" htmlFor="avg">Ø-Puls</label>
          <input id="avg" className="input text-lg" inputMode="numeric" placeholder="145" value={avgHr} onChange={(e) => setAvgHr(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="max">Max-Puls</label>
          <input id="max" className="input text-lg" inputMode="numeric" placeholder="168" value={maxHr} onChange={(e) => setMaxHr(e.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface-2 p-3 text-center">
        <Metric label="Pace" value={p ? `${formatPace(p)} /km` : "–"} />
        <Metric label="Effizienz" value={eff ? formatNumber(eff, 3) : "–"} />
        <Metric label="Zone (Ø)" value={zone ? `Z${zone}` : hrMax ? "–" : "HFmax?"} />
      </div>
      {duration && secs == null && <p className="text-sm text-danger">Dauer bitte als h:mm:ss oder mm:ss eingeben.</p>}

      <button className="btn-primary min-h-14" disabled={!valid || status === "busy"}>
        {status === "busy" ? "Speichere …" : status === "saved" ? "Gespeichert ✓" : "Lauf speichern"}
      </button>
      {error && <p className="text-sm text-danger">{error}</p>}
    </form>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-muted">{label}</div>
      <div className="font-bold tabular-nums">{value}</div>
    </div>
  );
}
