import { ZONES, type Zone } from "./zones";

/**
 * Cities the business delivers to.
 *
 * Modelled as a list from the start even though only Chiclayo is live: the
 * owner plans to expand, and a second city added later to a hardcoded
 * "Chiclayo" would mean touching the header, the hours logic, the delivery
 * zones and the schedule copy at once.
 *
 * Hours belong to the area, not to the site: a second city may well open and
 * close at different times.
 */
export type ServiceArea = {
  id: string;
  /** Shown in the header: "Chiclayo". */
  city: string;
  /** Province or department, for the schedule sheet. */
  region: string;
  /** Minutes past midnight, local time. Windows may cross midnight. */
  opensMinutes: number;
  closesMinutes: number;
  /** Human-readable version of the window. */
  hoursText: string;
  /** Delivery estimate range, in minutes. */
  eta: { min: number; max: number };
  /** Delivery zones inside this city. */
  zones: Zone[];
  /** False for cities that are announced but not yet operating. */
  live: boolean;
};

const HOURS_CHICLAYO = {
  opensMinutes: 21 * 60,
  closesMinutes: 4 * 60 + 30,
  hoursText: "9:00 PM — 4:30 AM",
};

export const SERVICE_AREAS: ServiceArea[] = [
  {
    id: "chiclayo",
    city: "Chiclayo",
    region: "Lambayeque",
    ...HOURS_CHICLAYO,
    eta: { min: 25, max: 40 },
    zones: ZONES,
    live: true,
  },
  // TODO(negocio): añadir aquí las ciudades nuevas conforme se abran. Basta
  // con sus horarios, su ETA y sus zonas — la UI ya las lista sola.
];

/** The area the site currently serves by default. */
export const DEFAULT_AREA_ID = "chiclayo";

export function areaById(id: string): ServiceArea | undefined {
  return SERVICE_AREAS.find((a) => a.id === id);
}

export function defaultArea(): ServiceArea {
  return areaById(DEFAULT_AREA_ID) ?? SERVICE_AREAS[0];
}

/** "25 – 40 minutos" — spelled out, because "min" reads as ambiguous. */
export function etaText(area: ServiceArea): string {
  return `${area.eta.min} – ${area.eta.max} minutos`;
}
