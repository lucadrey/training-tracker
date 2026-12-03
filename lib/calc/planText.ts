import type { Range, WarmupSet } from "@/lib/plan/types";
import { parseDecimal } from "./parse";

/** "60" → 60, "120-180" / "120–180" → {min:120,max:180}, "" → undefined. null = invalid. */
export function parseRest(input: string): number | Range | undefined | null {
  const s = input.trim();
  if (!s) return undefined;
  const m = /^(\d+)\s*(?:[-–]\s*(\d+))?$/.exec(s);
  if (!m) return null;
  const a = Number(m[1]);
  if (m[2] == null) return a;
  const b = Number(m[2]);
  return b >= a ? { min: a, max: b } : null;
}

export function formatRestInput(rest: number | Range | undefined): string {
  if (rest == null) return "";
  if (typeof rest === "number") return String(rest);
  return rest.min === rest.max ? String(rest.min) : `${rest.min}-${rest.max}`;
}

/**
 * "8x0, 5x20, 3x40" → warm-up sets. "10x" or "10x?" = load chosen freely.
 * Accepts x, × or *, comma or semicolon separated. null = invalid.
 */
export function parseWarmupSets(input: string): WarmupSet[] | null {
  const s = input.trim();
  if (!s) return [];
  const out: WarmupSet[] = [];
  // "," separates sets only when a new "<reps>x" follows (so "52,5" stays a decimal)
  for (const part of s.split(/;|,(?=\s*\d+\s*[x×*])/)) {
    const m = /^\s*(\d+)\s*[x×*]\s*([\d.,]*|\?)\s*(?:kg)?\s*$/i.exec(part);
    if (!m) return null;
    const load = m[2] === "" || m[2] === "?" ? null : parseDecimal(m[2]);
    if (m[2] !== "" && m[2] !== "?" && load == null) return null;
    out.push({ reps: Number(m[1]), load });
  }
  return out;
}

export function formatWarmupSets(sets: WarmupSet[] | undefined): string {
  return (sets ?? []).map((w) => `${w.reps}x${w.load == null ? "" : String(w.load).replace(".", ",")}`).join(", ");
}

/** URL/ID-safe slug for new plan ids: "Upper C – Beine" → "upper_c_beine" */
export function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/ä/g, "ae")
      .replace(/ö/g, "oe")
      .replace(/ü/g, "ue")
      .replace(/ß/g, "ss")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "item"
  );
}

/** Makes `base` unique among `taken` by appending _2, _3 … */
export function uniqueId(base: string, taken: string[]): string {
  if (!taken.includes(base)) return base;
  let i = 2;
  while (taken.includes(`${base}_${i}`)) i++;
  return `${base}_${i}`;
}
