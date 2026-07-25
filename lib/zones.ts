import { soles } from "./catalog/pricing";
import type { Money } from "./catalog/types";

/**
 * Delivery zones for Chiclayo.
 *
 * ⚠️ [confirmar] Zone list and fees are carried over from v1, where they were
 * already marked draft. The owner has NOT confirmed them — see the plan.
 */

export type Zone = {
  id: string;
  name: string;
  fee: Money;
  note?: string;
  /** Zone centroid (OpenStreetMap), used to guess the nearest zone from GPS. */
  lat: number;
  lng: number;
};

export const ZONES: Zone[] = [
  { id: "centro", name: "Chiclayo Centro", fee: soles(4), lat: -6.7716, lng: -79.8387 },
  { id: "santa-victoria", name: "Santa Victoria", fee: soles(4), lat: -6.7812, lng: -79.8385 },
  { id: "la-victoria", name: "La Victoria", fee: soles(5), lat: -6.8071, lng: -79.8519 },
  { id: "villarreal", name: "Federico Villarreal", fee: soles(5), lat: -6.7743, lng: -79.8543 },
  { id: "jlo", name: "José Leonardo Ortiz (JLO)", fee: soles(6), lat: -6.7421, lng: -79.8342 },
  { id: "pimentel", name: "Pimentel", fee: soles(8), note: "según punto", lat: -6.8208, lng: -79.9187 },
];

/** Fallback map centre when GPS is unavailable. */
export const CITY_CENTER = { lat: -6.7714, lng: -79.8409 } as const;

/** Beyond this distance from the nearest zone we ask the user to confirm. */
export const COVERAGE_KM = 12;

export function zoneById(id: string): Zone | undefined {
  return ZONES.find((z) => z.id === id);
}

export const MIN_FEE = Math.min(...ZONES.map((z) => z.fee));

/** Great-circle distance in kilometres. */
export function distanceKm(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** Nearest zone to a GPS point, with its distance. */
export function nearestZone(
  lat: number,
  lng: number,
): { zone: Zone; km: number } {
  let best = ZONES[0];
  let bestKm = Infinity;
  for (const zone of ZONES) {
    const km = distanceKm(lat, lng, zone.lat, zone.lng);
    if (km < bestKm) {
      bestKm = km;
      best = zone;
    }
  }
  return { zone: best, km: bestKm };
}
