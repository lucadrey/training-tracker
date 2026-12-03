"use client";

import { useMemo, useState } from "react";
import type { Exercise } from "@/lib/types";
import { CATEGORY_LABEL } from "@/lib/labels";

interface Props {
  exercises: Exercise[];
  recentIds: string[];
  excludeIds: string[];
  onPick: (ex: Exercise) => void;
  onCreate: (name: string) => void;
  onClose: () => void;
}

export function ExercisePicker({ exercises, recentIds, excludeIds, onPick, onCreate, onClose }: Props) {
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();

  const available = exercises.filter((e) => !excludeIds.includes(e.id));
  const filtered = useMemo(
    () => available.filter((e) => e.name.toLowerCase().includes(query)),
    [available, query],
  );
  const recent = query
    ? []
    : recentIds.map((id) => available.find((e) => e.id === id)).filter((e): e is Exercise => !!e);
  const rest = query ? filtered : filtered.filter((e) => !recent.includes(e));
  const exact = exercises.some((e) => e.name.toLowerCase() === query);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-bg" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="mx-auto flex w-full max-w-lg items-center gap-2 p-4">
        <input
          autoFocus
          className="input"
          placeholder="Übung suchen …"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button className="btn-secondary" onClick={onClose}>
          Zurück
        </button>
      </div>
      <div className="mx-auto w-full max-w-lg flex-1 overflow-y-auto px-4 pb-10">
        {recent.length > 0 && (
          <>
            <h3 className="mb-2 text-xs uppercase tracking-wide text-muted">Zuletzt genutzt</h3>
            <List items={recent} onPick={onPick} />
            <h3 className="mb-2 mt-4 text-xs uppercase tracking-wide text-muted">Alle</h3>
          </>
        )}
        <List items={rest} onPick={onPick} />
        {query && !exact && (
          <button className="btn-secondary mt-3 w-full" onClick={() => onCreate(q.trim())}>
            + „{q.trim()}“ als neue Übung anlegen
          </button>
        )}
      </div>
    </div>
  );
}

function List({ items, onPick }: { items: Exercise[]; onPick: (e: Exercise) => void }) {
  return (
    <ul className="flex flex-col gap-1.5">
      {items.map((e) => (
        <li key={e.id}>
          <button
            className="flex min-h-14 w-full items-center justify-between rounded-xl bg-surface px-4 text-left active:bg-surface-2"
            onClick={() => onPick(e)}
          >
            <span className="font-medium">{e.name}</span>
            <span className="text-xs text-muted">{CATEGORY_LABEL[e.category]}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
