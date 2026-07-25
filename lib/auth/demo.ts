/**
 * [demo] Placeholder account data.
 *
 * There is no backend yet (see CLAUDE.md — persistence arrives with the POS),
 * so the account feature runs on fixtures. Everything here is shaped the way
 * the real API is expected to answer, so swapping this module for fetch calls
 * should not touch the UI.
 */

export type DemoUser = {
  name: string;
  phone: string;
  provider: "google" | "phone";
};

export type DemoOrder = {
  ref: string;
  /** Display-ready date string — formatting dates is out of scope for a demo. */
  dateLabel: string;
  status: "on_the_way" | "delivered";
  /** e.g. "2× Alitas BBQ · 1× Chaufa especial" */
  itemsLabel: string;
  /** Integer cents — the project's Money rule still applies. */
  totalCents: number;
};

export type SavedAddress = {
  id: string;
  label: string;
  zoneId: string;
  address: string;
  reference?: string;
};

/** The Google button signs straight into this account, like a real OAuth return. */
export const DEMO_USER: DemoUser = {
  name: "María Quispe",
  phone: "987654321",
  provider: "google",
};

/** Shown in the OTP step; any other code is rejected so the validation is real. */
export const DEMO_OTP = "123456";

export const DEMO_ORDERS: DemoOrder[] = [
  {
    ref: "DM-8K2Q",
    dateLabel: "Hoy, 1:24 a. m.",
    status: "on_the_way",
    itemsLabel: "2× Alitas BBQ · 1× Chaufa especial · 1× Gaseosa 1.5L",
    totalCents: 5290,
  },
  {
    ref: "DM-3F7A",
    dateLabel: "Ayer, 12:08 a. m.",
    status: "delivered",
    itemsLabel: "1× Broaster familiar · 2× Papas fritas",
    totalCents: 4400,
  },
  {
    ref: "DM-9C1E",
    dateLabel: "Sábado, 2:47 a. m.",
    status: "delivered",
    itemsLabel: "1× Hamburguesa royal · 1× Salchipapa",
    totalCents: 3150,
  },
];

export const DEMO_ADDRESSES: SavedAddress[] = [
  {
    id: "addr-casa",
    label: "Casa",
    zoneId: "centro",
    address: "Calle Lima 742, dpto 301",
    reference: "Portón azul, frente a la bodega",
  },
  {
    id: "addr-trabajo",
    label: "Trabajo",
    zoneId: "jlo",
    address: "Av. Sáenz Peña 215",
    reference: "Oficina 204, segundo piso",
  },
];
