/** Pace in seconds per km. Returns null for invalid input. */
export function pace(distanceKm: number, durationS: number): number | null {
  if (!(distanceKm > 0) || !(durationS > 0)) return null;
  return durationS / distanceKm;
}

/** Formats seconds/km as "m:ss" (e.g. 312 → "5:12"). */
export function formatPace(secondsPerKm: number | null): string {
  if (secondsPerKm == null || !Number.isFinite(secondsPerKm)) return "–";
  let total = Math.round(secondsPerKm);
  const m = Math.floor(total / 60);
  total -= m * 60;
  return `${m}:${String(total).padStart(2, "0")}`;
}

/** Formats a duration in seconds as "h:mm:ss" or "m:ss". */
export function formatDuration(durationS: number | null): string {
  if (durationS == null || !Number.isFinite(durationS) || durationS < 0) return "–";
  const s = Math.round(durationS);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

/**
 * Parses "h:mm:ss", "mm:ss" or plain minutes ("45") into seconds.
 * Returns null if the string is not a valid duration.
 */
export function parseDuration(input: string): number | null {
  const str = input.trim();
  if (!str) return null;
  const parts = str.split(":");
  if (parts.length > 3) return null;
  if (!parts.every((p) => /^\d+$/.test(p))) return null;
  const nums = parts.map(Number);
  if (nums.length === 1) return nums[0] * 60;
  const [last, secondLast] = [nums[nums.length - 1], nums[nums.length - 2]];
  if (last >= 60) return null;
  if (nums.length === 2) return secondLast * 60 + last;
  if (secondLast >= 60) return null;
  return nums[0] * 3600 + secondLast * 60 + last;
}
