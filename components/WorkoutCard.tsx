import Link from "next/link";
import type { WorkoutListItem } from "@/lib/queries";
import { PLAN_MODE_LABEL, RUN_TYPE_LABEL, WORKOUT_TYPE_ICON, WORKOUT_TYPE_LABEL, formatDateDe, formatNumber } from "@/lib/labels";
import { formatDuration, formatPace, pace } from "@/lib/calc";

export function WorkoutCard({ w, dayNames }: { w: WorkoutListItem; dayNames?: Record<string, string> }) {
  let detail: string;
  if (w.type === "run" && w.run) {
    detail = `${formatNumber(w.run.distance_km, 2)} km · ${formatDuration(w.run.duration_s)} · ${formatPace(
      pace(w.run.distance_km, w.run.duration_s),
    )} /km`;
  } else if (w.type === "run") {
    detail = "Noch keine Laufdaten";
  } else if (w.setCount > 0) {
    detail = `${w.setCount} Sätze · ${w.exerciseNames.slice(0, 3).join(", ")}${w.exerciseNames.length > 3 ? " …" : ""}`;
  } else {
    detail = w.notes?.slice(0, 60) || "Keine Sätze";
  }

  const dayName = w.plan_day_id ? dayNames?.[w.plan_day_id] : undefined;
  const title =
    w.type === "run" && w.run
      ? `${WORKOUT_TYPE_LABEL.run} · ${RUN_TYPE_LABEL[w.run.run_type]}`
      : dayName
        ? `${dayName.split("–")[0].trim()}${w.plan_mode && w.plan_mode !== "normal" ? ` · ${PLAN_MODE_LABEL[w.plan_mode]}` : ""}`
        : WORKOUT_TYPE_LABEL[w.type];

  return (
    <Link href={`/workout/${w.id}`} className="card flex items-center gap-3 active:bg-surface-2">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-xl">
        {WORKOUT_TYPE_ICON[w.type]}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-semibold">{title}</span>
          <span className="shrink-0 text-sm text-muted">{formatDateDe(w.date)}</span>
        </div>
        <p className="truncate text-sm text-muted">{detail}</p>
      </div>
    </Link>
  );
}
