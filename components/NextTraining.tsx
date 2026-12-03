"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { startPlanWorkout, type PlanRow } from "@/lib/plan/store";
import { today, type DeloadStatus } from "@/lib/calc";
import type { PlanMode } from "@/lib/plan/types";
import { PLAN_MODE_LABEL, formatDateDe } from "@/lib/labels";

interface Props {
  plan: PlanRow;
  nextDayId: string;
  lastDateByDay: Record<string, string>;
  deload: DeloadStatus;
  /** plan workout started today, if any */
  todayWorkout: { id: string; dayName: string } | null;
}

export function NextTraining({ plan, nextDayId, lastDateByDay, deload, todayWorkout }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const next = plan.plan.days.find((d) => d.id === nextDayId) ?? plan.plan.days[0];
  const suggestedMode: PlanMode = deload.due ? "deload" : "normal";

  async function start(dayId: string, mode: PlanMode) {
    setBusy(dayId + mode);
    setError(null);
    try {
      const id = await startPlanWorkout(createClient(), plan, dayId, today(), mode);
      router.push(`/workout/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Fehler");
      setBusy(null);
    }
  }

  if (!next) return null;
  const exerciseCount = next.exercises.filter((e) => !e.optional).length;

  return (
    <section className="card flex flex-col gap-3 border-accent/40">
      <div className="flex items-baseline justify-between">
        <span className="text-xs uppercase tracking-wide text-muted">Nächstes Training · {plan.name}</span>
        <Link href="/plan" className="text-sm text-accent">
          Plan
        </Link>
      </div>

      {todayWorkout ? (
        <Link href={`/workout/${todayWorkout.id}`} className="btn-primary min-h-16 text-lg">
          ▶ Weiter: {todayWorkout.dayName}
        </Link>
      ) : (
        <>
          <div>
            <h2 className="text-xl font-bold">{next.name}</h2>
            <p className="text-sm text-muted">
              {exerciseCount} Übungen{next.durationMin ? ` · ca. ${next.durationMin} min` : ""}
              {lastDateByDay[next.id] ? ` · zuletzt ${formatDateDe(lastDateByDay[next.id])}` : ""}
            </p>
          </div>
          <button
            className="btn-primary min-h-16 text-lg"
            disabled={busy != null}
            onClick={() => start(next.id, suggestedMode)}
          >
            {busy === next.id + suggestedMode ? "Lege an …" : `▶ ${next.name.split("–")[0].trim()} starten`}
            {suggestedMode !== "normal" && ` (${PLAN_MODE_LABEL[suggestedMode]})`}
          </button>
        </>
      )}

      {deload.due && (
        <p className="rounded-lg bg-surface-2 px-3 py-2 text-sm">
          {deload.overdue ? "⚠️ Deload überfällig" : "Deload fällig"} – {deload.weeksSince} Wochen seit dem letzten. Diese Woche ohne
          Muskelversagen und ohne Intensitätstechniken.
        </p>
      )}

      <div className="flex flex-wrap gap-1.5">
        {plan.plan.days
          .filter((d) => d.id !== next.id || todayWorkout)
          .map((d) => (
            <button
              key={d.id}
              className="btn-secondary min-h-10 px-3 text-sm"
              disabled={busy != null}
              onClick={() => start(d.id, "normal")}
            >
              {busy === d.id + "normal" ? "…" : d.name.split("–")[0].trim()}
            </button>
          ))}
        <Link href="/workout/new" className="btn-secondary min-h-10 px-3 text-sm">
          Freies Training
        </Link>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
    </section>
  );
}
