/**
 * Legal identity of the business, consumed by the privacy notice and the footer.
 *
 * ⚠️ Every field marked [confirmar] is placeholder data: the notice is NOT
 * legally usable until the owner replaces it. They live here rather than inline
 * in the page so there is exactly one place to edit — a privacy notice that
 * names the wrong entity is worse than none, because it misidentifies who the
 * customer must write to in order to exercise their rights.
 *
 * Peru's framework: Ley N° 29733 (Protección de Datos Personales) and its
 * regulation, D.S. N° 016-2024-JUS. The supervisory authority is the Autoridad
 * Nacional de Protección de Datos Personales, under MINJUSDH.
 */

export const LEGAL = {
  /** [confirmar] Razón social exactly as registered with SUNAT. */
  legalName: "[confirmar: razón social registrada en SUNAT]",
  /** [confirmar] RUC. Culqi onboarding accepts RUC 10 as well as 20. */
  taxId: "[confirmar: RUC]",
  /** [confirmar] Domicilio fiscal — this is where paper ARCO requests land. */
  address: "[confirmar: domicilio fiscal], Chiclayo, Lambayeque, Perú",
  /** [confirmar] Mailbox someone actually reads: ARCO deadlines run in days. */
  privacyEmail: "[confirmar: correo de privacidad]",
  /** Shown at the foot of the notice. Bump it whenever the text changes. */
  updatedAt: "julio de 2026",
} as const;

/** Who built the site. Rendered as an outbound credit in the footer. */
export const AUTHOR = {
  name: "Mauricio Soto",
  url: "https://mauriciosoto.vercel.app/",
} as const;

export const PRIVACY_PATH = "/privacidad";

/**
 * Statutory response windows under Ley 29733, in working days. Access gets a
 * longer window than the rest; the notice quotes both, so they are stated once
 * here instead of being retyped into prose that can drift.
 */
export const ARCO_DEADLINES = {
  access: 20,
  other: 10,
} as const;

/**
 * Processing the customer can refuse without losing the service.
 *
 * Deliberately empty. An empty list makes the notice state that order data is
 * used only to deliver the order — which is what the code currently does. The
 * moment the business sends promos, a purpose has to be declared HERE first:
 * under Ley 29733 consent is only valid for purposes that were disclosed, and
 * declaring a purpose that isn't real is as defective as omitting one that is.
 *
 * See the note at the end of this file for what belongs in the list.
 */
export const VOLUNTARY_PURPOSES: readonly string[] = [
  // TODO(dueño): declarar aquí las finalidades opcionales reales del negocio.
];
