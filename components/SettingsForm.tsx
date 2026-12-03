"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatDuration, hrZones, parseDecimal, parseDuration, parseIntOrNull } from "@/lib/calc";
import type { UserSettings } from "@/lib/types";

export function SettingsForm({ settings, userId }: { settings: UserSettings | null; userId: string }) {
  const router = useRouter();
  const [bw, setBw] = useState(settings?.body_weight_kg?.toString().replace(".", ",") ?? "");
  const [hrMax, setHrMax] = useState(settings?.hr_max?.toString() ?? "");
  const [hrRest, setHrRest] = useState(settings?.hr_rest?.toString() ?? "");
  const [goalDist, setGoalDist] = useState(settings?.goal_distance_km?.toString().replace(".", ",") ?? "");
  const [goalTime, setGoalTime] = useState(settings?.goal_time_s ? formatDuration(settings.goal_time_s) : "");
  const [goalDate, setGoalDate] = useState(settings?.goal_date ?? "");
  const [status, setStatus] = useState<"idle" | "busy" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);

  const zones = hrZones(parseIntOrNull(hrMax) ?? 0);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const goal_time_s = goalTime ? parseDuration(goalTime) : null;
    if (goalTime && goal_time_s == null) return setError("Zielzeit bitte als h:mm:ss.");
    setStatus("busy");
    setError(null);
    const { error } = await createClient()
      .from("user_settings")
      .upsert({
        user_id: userId,
        body_weight_kg: parseDecimal(bw),
        hr_max: parseIntOrNull(hrMax),
        hr_rest: parseIntOrNull(hrRest),
        goal_distance_km: parseDecimal(goalDist),
        goal_time_s,
        goal_date: goalDate || null,
      });
    if (error) {
      setError(error.message);
      setStatus("idle");
    } else {
      setStatus("saved");
      router.refresh();
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4" onChange={() => setStatus("idle")}>
      <section className="card grid grid-cols-3 gap-3">
        <h2 className="h2 col-span-3">Körper</h2>
        <Field id="bw" label="Gewicht (kg)" value={bw} onChange={setBw} inputMode="decimal" />
        <Field id="hrmax" label="HFmax" value={hrMax} onChange={setHrMax} inputMode="numeric" />
        <Field id="hrrest" label="Ruhepuls" value={hrRest} onChange={setHrRest} inputMode="numeric" />
        {zones.length > 0 && (
          <ul className="col-span-3 grid grid-cols-5 gap-1 text-center text-xs">
            {zones.map((z) => (
              <li key={z.zone} className="rounded-lg bg-surface-2 py-1.5">
                <div className="font-semibold">Z{z.zone}</div>
                <div className="text-muted tabular-nums">
                  {z.max === Infinity ? `> ${z.min}` : `${z.min}–${z.max - 1}`}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card grid grid-cols-2 gap-3">
        <h2 className="h2 col-span-2">Rennziel</h2>
        <Field id="gdist" label="Distanz (km)" value={goalDist} onChange={setGoalDist} inputMode="decimal" placeholder="21,0975" />
        <Field id="gtime" label="Zielzeit (h:mm:ss)" value={goalTime} onChange={setGoalTime} inputMode="numeric" placeholder="1:40:00" />
        <div className="col-span-2">
          <label className="label" htmlFor="gdate">Datum</label>
          <input id="gdate" type="date" className="input" value={goalDate} onChange={(e) => setGoalDate(e.target.value)} />
        </div>
      </section>

      <button className="btn-primary" disabled={status === "busy"}>
        {status === "busy" ? "Speichere …" : status === "saved" ? "Gespeichert ✓" : "Einstellungen speichern"}
      </button>
      {error && <p className="text-sm text-danger">{error}</p>}
    </form>
  );
}

function Field(props: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  inputMode: "decimal" | "numeric";
  placeholder?: string;
}) {
  return (
    <div>
      <label className="label" htmlFor={props.id}>{props.label}</label>
      <input
        id={props.id}
        className="input"
        inputMode={props.inputMode}
        placeholder={props.placeholder}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
      />
    </div>
  );
}
