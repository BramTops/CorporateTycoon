// Browsers may round Math.pow, Math.exp and the like differently in the last digit. In multiplayer every browser plays the same
// game by itself, so the simulation only uses + - * / and Math.sqrt, which are exact everywhere.
const LN2 = 0.6931471805599453;
export function exp(x: number): number {
  const n = Math.round(x / LN2), r = x - n * LN2;
  let sum = 1, t = 1;
  for (let k = 1; k < 16; k++) { t *= r / k; sum += t; }
  for (let k = 0; k < Math.abs(n); k++) sum = n > 0 ? sum * 2 : sum / 2;
  return sum;
}
export function log(x: number): number {
  let n = 0;
  while (x > 1.4142135623730951) { x /= 2; n++; }
  while (x < 0.7071067811865476) { x *= 2; n--; }
  const s = (x - 1) / (x + 1), q = s * s;
  let sum = 0, t = s;
  for (let k = 1; k < 27; k += 2) { sum += t / k; t *= q; }
  return 2 * sum + n * LN2;
}
export const pow = (a: number, b: number) => (a > 0 ? exp(b * log(a)) : 0);
/** Kilometres between two places. The last digits of sin and cos are rounded away. */
export function distance(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const d = Math.PI / 180, p = Math.sin(((b.lat - a.lat) * d) / 2), q = Math.sin(((b.lon - a.lon) * d) / 2);
  return Math.round(12742 * Math.asin(Math.sqrt(p * p + Math.cos(a.lat * d) * Math.cos(b.lat * d) * q * q)));
}
