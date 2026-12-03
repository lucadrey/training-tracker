"use client";

import { useEffect, useState } from "react";

/** Countdown after a set. Tap to dismiss, ±15 s to adjust. */
export function RestTimer({ seconds, startedAt, onDone }: { seconds: number; startedAt: number; onDone: () => void }) {
  const [now, setNow] = useState(Date.now());
  const [extra, setExtra] = useState(0);
  useEffect(() => {
    setExtra(0);
  }, [startedAt]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  const left = Math.ceil((startedAt + (seconds + extra) * 1000 - now) / 1000);
  const over = left <= 0;
  const abs = Math.abs(left);
  const text = `${over ? "+" : ""}${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, "0")}`;

  return (
    <div
      className={`fixed inset-x-0 z-40 mx-auto flex max-w-lg items-center gap-2 px-4`}
      style={{ bottom: "calc(4.5rem + env(safe-area-inset-bottom))" }}
    >
      <div
        className={`flex flex-1 items-center justify-between rounded-2xl border px-4 py-2 shadow-lg ${
          over ? "border-accent bg-accent text-accent-fg" : "border-line bg-surface-2"
        }`}
      >
        <span className="text-sm">{over ? "Pause vorbei – los!" : "Pause"}</span>
        <span className="text-2xl font-bold tabular-nums">{text}</span>
        <div className="flex gap-1">
          <button className="h-10 w-10 rounded-lg bg-black/20 text-sm" onClick={() => setExtra((e) => e - 15)} aria-label="15 Sekunden weniger">
            −15
          </button>
          <button className="h-10 w-10 rounded-lg bg-black/20 text-sm" onClick={() => setExtra((e) => e + 15)} aria-label="15 Sekunden mehr">
            +15
          </button>
          <button className="h-10 w-10 rounded-lg bg-black/20" onClick={onDone} aria-label="Pause beenden">
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}
