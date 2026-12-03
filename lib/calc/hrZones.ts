export interface HrZone {
  zone: 1 | 2 | 3 | 4 | 5;
  /** inclusive lower bound in bpm */
  min: number;
  /** exclusive upper bound in bpm (Infinity for Z5) */
  max: number;
}

/** Zone boundaries as fraction of HRmax. */
export const ZONE_BOUNDS = [0, 0.6, 0.75, 0.85, 0.92, Infinity] as const;

/** Z1 < 60 %, Z2 60–75 %, Z3 75–85 %, Z4 85–92 %, Z5 > 92 % HRmax. */
export function hrZones(hrMax: number): HrZone[] {
  if (!(hrMax > 0)) return [];
  return [1, 2, 3, 4, 5].map((z) => ({
    zone: z as HrZone["zone"],
    min: Math.round(ZONE_BOUNDS[z - 1] * hrMax),
    max: z === 5 ? Infinity : Math.round(ZONE_BOUNDS[z] * hrMax),
  }));
}

/** Zone (1–5) for a given heart rate, or null if hrMax is unknown. */
export function zoneFor(hr: number, hrMax: number): HrZone["zone"] | null {
  if (!(hrMax > 0) || !(hr > 0)) return null;
  const pct = hr / hrMax;
  for (let z = 1; z <= 5; z++) {
    if (pct < ZONE_BOUNDS[z]) return z as HrZone["zone"];
  }
  return 5;
}
