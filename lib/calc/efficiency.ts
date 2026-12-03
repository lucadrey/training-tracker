/**
 * Running efficiency: speed (m/min) ÷ average heart rate.
 * Rising values on easy runs mean improving aerobic fitness.
 */
export function efficiency(
  distanceKm: number,
  durationS: number,
  avgHr: number,
): number | null {
  if (!(distanceKm > 0) || !(durationS > 0) || !(avgHr > 0)) return null;
  const metersPerMin = (distanceKm * 1000) / (durationS / 60);
  return Math.round((metersPerMin / avgHr) * 1000) / 1000;
}
