"use client";

import { useEffect, useState } from "react";
import { parseDecimal, step } from "@/lib/calc";

interface Props {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  delta: number;
  unit?: string;
  min?: number;
  decimals?: boolean;
}

/** Big thumb-friendly −/+ stepper with an editable number in the middle. */
export function Stepper({ label, value, onChange, delta, unit, min = 0, decimals = false }: Props) {
  const [text, setText] = useState(fmt(value));
  useEffect(() => setText(fmt(value)), [value]);

  return (
    <div className="flex flex-col gap-1">
      <span className="text-center text-xs text-muted">
        {label}
        {unit ? ` (${unit})` : ""}
      </span>
      <div className="flex items-stretch gap-1.5">
        <button
          type="button"
          aria-label={`${label} minus ${delta}`}
          className="h-14 w-14 shrink-0 rounded-xl bg-surface-2 text-2xl font-bold active:bg-line"
          onClick={() => onChange(step(value, -delta, min))}
        >
          −
        </button>
        <input
          className="h-14 w-full min-w-0 rounded-xl border border-line bg-bg text-center text-2xl font-bold tabular-nums focus:border-accent focus:outline-none"
          inputMode={decimals ? "decimal" : "numeric"}
          value={text}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            setText(e.target.value);
            const n = parseDecimal(e.target.value);
            onChange(n == null ? null : decimals ? n : Math.round(n));
          }}
        />
        <button
          type="button"
          aria-label={`${label} plus ${delta}`}
          className="h-14 w-14 shrink-0 rounded-xl bg-surface-2 text-2xl font-bold active:bg-line"
          onClick={() => onChange(step(value, delta, min))}
        >
          +
        </button>
      </div>
    </div>
  );
}

function fmt(v: number | null): string {
  return v == null ? "" : String(v).replace(".", ",");
}
