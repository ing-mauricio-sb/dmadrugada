"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useCart } from "@/lib/cart/store";
import { useAuth } from "@/lib/auth/store";
import { formatPrice, lineTotal } from "@/lib/catalog/pricing";
import { productById } from "@/lib/catalog/local-catalog";
import { ZONES, nearestZone, COVERAGE_KM, zoneById } from "@/lib/zones";
import {
  METHOD_LABELS,
  availableMethods,
  type PaymentMethodId,
} from "@/lib/payments/types";
import { openStateAt, orderingPolicy, type OrderingPolicy } from "@/lib/hours";
import { useIsDesktop } from "@/lib/use-is-desktop";
import { CONTAINER_PAD } from "@/lib/layout";

type FieldErrors = Partial<
  Record<"name" | "phone" | "zoneId" | "address", string>
>;

/** One line under each method, so the choice needs no prior knowledge. */
const METHOD_HINTS: Partial<Record<PaymentMethodId, string>> = {
  cash_on_delivery: "Pagas cuando llegue tu pedido",
  manual_yape: "Te mostramos el QR al confirmar",
};

export function CheckoutScreen() {
  const router = useRouter();
  const { lines, subtotal, hydrated, reset } = useCart();
  const { user, addresses } = useAuth();
  const isDesktop = useIsDesktop();

  // True once the order is accepted: blocks the empty-cart redirect below
  // from racing the navigation to the confirmation screen.
  const [orderPlaced, setOrderPlaced] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [address, setAddress] = useState("");
  const [reference, setReference] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [chosenMethod, setChosenMethod] =
    useState<PaymentMethodId>("cash_on_delivery");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [geoState, setGeoState] = useState<
    "idle" | "loading" | "done" | "denied"
  >("idle");
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  // Null until mounted — see the note in CartScreen about SSR clock mismatch.
  const [policy, setPolicy] = useState<OrderingPolicy | null>(null);

  useEffect(() => {
    const update = () => setPolicy(orderingPolicy(openStateAt(new Date())));
    update();
    const id = setInterval(update, 60_000);
    return () => clearInterval(id);
  }, []);

  const deliveryFee = zoneId ? (zoneById(zoneId)?.fee ?? 0) : 0;
  const total = subtotal + deliveryFee;
  const methods = useMemo(() => availableMethods(total), [total]);

  useEffect(() => {
    if (hydrated && lines.length === 0 && !orderPlaced)
      router.replace("/carrito");
  }, [hydrated, lines.length, orderPlaced, router]);

  // A signed-in customer shouldn't retype what we already know. React's
  // sanctioned alternative to an effect for reacting to a value change is
  // set-state-during-render behind a previous-value guard; the functional
  // setters keep anything already typed when the session hydrates late.
  const [prefilledFor, setPrefilledFor] = useState(user);
  if (user !== prefilledFor) {
    setPrefilledFor(user);
    if (user) {
      setName((prev) => prev || user.name);
      setPhone((prev) => prev || user.phone);
    }
  }

  // Derived, not stored: if the total crosses a method's ceiling (Yape caps at
  // S/2,000) the choice silently falls back instead of leaving an unavailable
  // method selected. Doing this in an effect would render twice.
  const method = methods.includes(chosenMethod) ? chosenMethod : methods[0];

  /**
   * Geolocation is a convenience, never a requirement. v1 refused to submit
   * without a map pin, which blocked anyone who denied permission — at 2 AM,
   * that is most people.
   */
  function useMyLocation() {
    if (!navigator.geolocation) {
      setGeoState("denied");
      return;
    }
    setGeoState("loading");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        setCoords({ lat, lng });
        setGeoState("done");
        // Offer the nearest zone, but never overwrite a deliberate choice.
        const { zone, km } = nearestZone(lat, lng);
        if (!zoneId && km <= COVERAGE_KM) setZoneId(zone.id);
      },
      () => setGeoState("denied"),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  function validate(): boolean {
    const next: FieldErrors = {};
    if (name.trim().length < 2) next.name = "Escribe tu nombre";
    if (!/^9\d{8}$/.test(phone.trim()))
      next.phone = "Celular de 9 dígitos que empiece en 9";
    if (!zoneId) next.zoneId = "Elige tu distrito";
    if (address.trim().length < 6)
      next.address = "Escribe tu dirección con calle y número";
    setErrors(next);

    const firstBad = Object.keys(next)[0];
    if (firstBad) {
      const el = document.getElementById(firstBad);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.focus({ preventScroll: true });
      return false;
    }
    return true;
  }

  async function submit() {
    if (!validate()) return;
    setSubmitting(true);
    setServerError(null);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // Only intent travels: ids, quantities, options. Never prices.
          items: lines.map((l) => ({
            productId: l.productId,
            qty: l.qty,
            selections: l.selections,
            note: l.note,
          })),
          delivery: {
            name: name.trim(),
            phone: phone.trim(),
            zoneId,
            address: address.trim(),
            reference: reference.trim() || undefined,
            lat: coords?.lat,
            lng: coords?.lng,
          },
          paymentMethod: method,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error ?? "No pudimos crear tu pedido.");
        return;
      }

      // Flag BEFORE emptying: the reset re-renders with an empty cart, and
      // without the flag the effect above would redirect to /carrito before
      // this push lands. `reset` (not `clear`) because the success screen is
      // the feedback — no "cart emptied" toast.
      setOrderPlaced(true);
      reset();
      router.push(`/pedido/${data.ref}?wa=${encodeURIComponent(data.waUrl)}`);
    } catch {
      setServerError("Revisa tu conexión e inténtalo de nuevo.");
    } finally {
      setSubmitting(false);
    }
  }

  // Totals and the submit control appear twice — mobile sticky footer and
  // desktop summary card — but only one copy is visible per breakpoint (the
  // same CSS swap as CartBar/CartPanel), so the logic stays in one place.
  // Same variant contract as renderSubmit: two copies, one id each.
  function renderTotals(variant: "mobile" | "desktop") {
    return (
      <dl id={`checkout-total-${variant}`} className="space-y-1 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Subtotal</dt>
          <dd className="font-bold">{formatPrice(subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Envío</dt>
          <dd className="font-bold">
            {zoneId ? formatPrice(deliveryFee) : "elige tu distrito"}
          </dd>
        </div>
        <div className="flex justify-between border-t-2 border-hair pt-1">
          <dt className="font-display font-extrabold">Total</dt>
          <dd className="font-display text-lg font-extrabold">
            {formatPrice(total)}
          </dd>
        </div>
      </dl>
    );
  }

  // `variant` exists for the voice assistant: the control renders twice (one
  // copy per breakpoint), so a single id would be invalid HTML and
  // querySelector could land on the hidden copy. The highlight resolver picks
  // the visible candidate between -mobile and -desktop.
  function renderSubmit(variant: "mobile" | "desktop") {
    return (
      <>
        {serverError && (
          <p role="alert" className="mb-2 text-sm font-bold text-danger">
            {serverError}
          </p>
        )}

        {policy === null || policy.canSubmit ? (
          <button
            id={`checkout-submit-${variant}`}
            type="button"
            onClick={submit}
            disabled={submitting}
            className="h-12 w-full rounded-full bg-blue-deep font-extrabold text-paper disabled:opacity-60"
          >
            {submitting ? "Enviando…" : `Confirmar pedido · ${formatPrice(total)}`}
          </button>
        ) : (
          <>
            <p className="mb-2 text-sm font-bold text-ink">{policy.notice}</p>
            <span className="flex h-12 items-center justify-center rounded-full bg-hair font-extrabold text-ink">
              {policy.ctaLabel}
            </span>
          </>
        )}
      </>
    );
  }

  if (!hydrated) {
    return (
      <div className="mx-auto w-full max-w-lg px-4 py-10">
        <p className="text-muted">Cargando…</p>
      </div>
    );
  }

  return (
    // `w-full` matters: in <body>'s flex column, `mx-auto` alone shrinks this
    // to its content width. Sticky footer instead of fixed, so its height is
    // real space rather than a padding value that has to be kept in sync.
    //
    // Deliberately narrower than the shared CONTAINER (5xl, not 7xl): a
    // checkout is one focused column-pair, and at 7xl the form fields would
    // stretch past a comfortable measure while the header and the grid lost
    // their shared left edge.
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col sm:max-w-3xl lg:max-w-5xl">
      <div className={`flex items-center gap-3 py-4 ${CONTAINER_PAD}`}>
        {/* On desktop /carrito redirects back here when the cart has items,
            so "back" must point at the menu or the user is trapped. */}
        <Link
          href={isDesktop ? "/" : "/carrito"}
          aria-label={isDesktop ? "Volver al menú" : "Volver al pedido"}
          className="grid size-11 place-items-center rounded-full border-2 border-hair text-blue-ink"
        >
          <span aria-hidden="true">←</span>
        </Link>
        <h1 className="font-display text-2xl font-extrabold">
          Finalizar pedido
        </h1>
      </div>

      <div
        className={`flex-1 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-12 lg:pb-10 ${CONTAINER_PAD}`}
      >
        <div className="space-y-4">
          <section className="rounded-2xl border-2 border-hair bg-paper p-4 sm:p-5">
            <h2 className="mb-3 font-display text-lg font-extrabold text-ink">
              1 · Tus datos
            </h2>
            <div className="space-y-4">
              <Field
                id="name"
                label="¿Cómo te llamas?"
                value={name}
                onChange={setName}
                error={errors.name}
                autoComplete="name"
              />

              <Field
                id="phone"
                label="Tu celular"
                value={phone}
                onChange={setPhone}
                error={errors.phone}
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="9XXXXXXXX"
                hint="Para avisarte cuando salga tu pedido."
              />
            </div>
          </section>

          <section className="rounded-2xl border-2 border-hair bg-paper p-4 sm:p-5">
            <h2 className="mb-3 font-display text-lg font-extrabold text-ink">
              2 · Entrega
            </h2>
            <div className="space-y-4">
              {/* One-tap autofill from the account. Chips are actions, not a
                  selection: the fields below stay editable afterwards. */}
              {user && addresses.length > 0 && (
                <div>
                  <p className="mb-1 font-display font-bold text-ink">
                    Tus direcciones
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {addresses.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          setZoneId(a.zoneId);
                          setAddress(a.address);
                          setReference(a.reference ?? "");
                        }}
                        aria-label={`Usar dirección ${a.label}`}
                        className="min-h-11 rounded-full border-2 border-hair px-4 text-sm font-bold text-ink transition-colors hover:border-blue"
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="zoneId"
                  className="mb-1 block font-display font-bold text-ink"
                >
                  Tu distrito
                </label>
                <select
                  id="zoneId"
                  value={zoneId}
                  onChange={(e) => setZoneId(e.target.value)}
                  aria-invalid={errors.zoneId ? true : undefined}
                  aria-describedby={errors.zoneId ? "zoneId-error" : undefined}
                  className={`min-h-12 w-full rounded-2xl border-2 bg-paper px-3 ${
                    errors.zoneId ? "border-danger" : "border-hair"
                  }`}
                >
                  <option value="">Elige tu distrito…</option>
                  {ZONES.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name} — envío {formatPrice(z.fee)}
                      {z.note ? ` (${z.note})` : ""}
                    </option>
                  ))}
                </select>
                {errors.zoneId && (
                  <p id="zoneId-error" role="alert" className="mt-1 text-sm font-bold text-danger">
                    {errors.zoneId}
                  </p>
                )}
              </div>

              <Field
                id="address"
                label="Tu dirección"
                value={address}
                onChange={setAddress}
                error={errors.address}
                autoComplete="street-address"
                placeholder="Av. Balta 123, dpto 4"
              />

              <Field
                id="reference"
                label="Referencia (opcional)"
                value={reference}
                onChange={setReference}
                placeholder="Portón azul, frente a la bodega"
              />

              {/* Optional helper. Its absence must never block the order. */}
              <div className="rounded-2xl border-2 border-hair p-3">
                <button
                  type="button"
                  onClick={useMyLocation}
                  disabled={geoState === "loading"}
                  className="min-h-11 w-full rounded-full border-2 border-blue px-4 font-bold text-blue-ink"
                >
                  {geoState === "loading"
                    ? "Buscando tu ubicación…"
                    : geoState === "done"
                      ? "✓ Ubicación agregada"
                      : "Usar mi ubicación (opcional)"}
                </button>
                <p className="mt-2 text-xs text-muted">
                  {geoState === "denied"
                    ? "No pudimos obtenerla, pero con tu dirección basta para llegar."
                    : "Ayuda al repartidor a encontrarte más rápido. No es obligatorio."}
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border-2 border-hair bg-paper p-4 sm:p-5">
            <fieldset className="border-0 p-0">
              <legend className="mb-3 font-display text-lg font-extrabold text-ink">
                3 · ¿Cómo quieres pagar?
              </legend>
              <div className="space-y-2">
                {methods.map((m) => (
                  <label
                    key={m}
                    className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border-2 px-3 py-2 transition-colors ${
                      method === m ? "border-blue bg-sky" : "border-hair"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment"
                      value={m}
                      checked={method === m}
                      onChange={() => setChosenMethod(m)}
                      className="size-5 shrink-0 accent-[var(--color-blue)]"
                    />
                    <span>
                      <span className="block font-bold">{METHOD_LABELS[m]}</span>
                      {METHOD_HINTS[m] && (
                        <span className="block text-xs text-muted">
                          {METHOD_HINTS[m]}
                        </span>
                      )}
                    </span>
                  </label>
                ))}
              </div>
              {!methods.includes("manual_yape") && (
                <p className="mt-2 text-xs text-muted">
                  Yape solo permite compras por internet hasta S/ 2,000 al día.
                </p>
              )}
            </fieldset>
          </section>
        </div>

        {/* Desktop order summary. Sticky so the total and the CTA stay in view
            while the form scrolls; the list itself scrolls when it grows. */}
        <aside className="hidden lg:block">
          <div className="sticky top-20 rounded-2xl border-2 border-hair bg-paper shadow-[0_2px_12px_rgba(7,33,66,0.06)]">
            <h2 className="border-b-2 border-hair px-5 py-4 font-display text-lg font-extrabold text-ink">
              Tu pedido
            </h2>
            <ul className="max-h-72 divide-y-2 divide-hair overflow-y-auto px-5">
              {lines.map((line) => {
                const product = productById(line.productId);
                return (
                  <li
                    key={line.key}
                    className="flex items-baseline justify-between gap-3 py-3 text-sm"
                  >
                    <span className="min-w-0 font-bold text-ink">
                      {line.qty}× {product?.name ?? "Producto no disponible"}
                    </span>
                    <span className="shrink-0 font-bold text-ink">
                      {formatPrice(lineTotal(line))}
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="space-y-3 border-t-2 border-hair p-5">
              {renderTotals("desktop")}
              {renderSubmit("desktop")}
            </div>
          </div>
        </aside>
      </div>

      <div className="sticky bottom-0 mt-auto border-t-2 border-hair bg-paper px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden">
        <div className="mb-2">{renderTotals("mobile")}</div>
        {renderSubmit("mobile")}
      </div>
    </div>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  ...rest
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  hint?: string;
  // `onChange` and `value` are re-declared above with our own signature, so
  // they have to be omitted here or the two definitions conflict.
} & Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "id" | "value" | "onChange"
>) {
  const describedBy =
    [error ? `${id}-error` : null, hint ? `${id}-hint` : null]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-display font-bold text-ink">
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`min-h-12 w-full rounded-2xl border-2 px-3 outline-none transition-colors ${
          error ? "border-danger" : "border-hair focus:border-blue"
        }`}
        {...rest}
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1 text-sm font-bold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
