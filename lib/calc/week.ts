/**
 * Week helpers. Weeks start on Monday (ISO 8601). Dates are plain
 * "YYYY-MM-DD" strings (local calendar day, no time zone shifting).
 */

export function parseDate(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toDateString(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Monday of the week containing `date`, as "YYYY-MM-DD". */
export function weekStart(date: string): string {
  const d = parseDate(date);
  const dow = (d.getUTCDay() + 6) % 7; // 0 = Monday
  d.setUTCDate(d.getUTCDate() - dow);
  return toDateString(d);
}

export function addDays(date: string, days: number): string {
  const d = parseDate(date);
  d.setUTCDate(d.getUTCDate() + days);
  return toDateString(d);
}

/** Today in the local time zone as "YYYY-MM-DD". */
export function today(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** List of week starts from the week of `from` to the week of `to` (inclusive). */
export function weekRange(from: string, to: string): string[] {
  const out: string[] = [];
  let w = weekStart(from);
  const end = weekStart(to);
  while (w <= end) {
    out.push(w);
    w = addDays(w, 7);
  }
  return out;
}
