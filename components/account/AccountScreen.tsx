"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { useAuth } from "@/lib/auth/store";
import { DEMO_ORDERS, type SavedAddress } from "@/lib/auth/demo";
import { ZONES, zoneById } from "@/lib/zones";
import { formatPrice } from "@/lib/catalog/pricing";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { AuthSheet } from "@/components/auth/AuthSheet";

/**
 * Account home: profile, orders and saved addresses.
 *
 * Orders come from fixtures (there is no backend yet); addresses live in the
 * demo auth store so add/remove actually works across reloads. Signed-out
 * visitors get a prompt with the AuthSheet instead of a redirect — bouncing
 * them away would punish curiosity about the nav item.
 */
export function AccountScreen() {
  const { user, addresses, hydrated, signOut, addAddress, removeAddress } =
    useAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [addressOpen, setAddressOpen] = useState(false);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const signInButtonRef = useRef<HTMLButtonElement>(null);
  const addAddressButtonRef = useRef<HTMLButtonElement>(null);

  if (!hydrated) {
    return (
      <main className="mx-auto w-full max-w-lg px-4 py-10">
        <p className="text-muted">Cargando tu cuenta…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="mx-auto w-full max-w-lg px-4 py-16 text-center">
        <Image
          src="/mascota.png"
          alt=""
          width={120}
          height={120}
          className="mx-auto"
        />
        <h1 className="mt-4 font-display text-2xl font-extrabold text-ink">
          Ingresa para ver tu cuenta
        </h1>
        <p className="mx-auto mt-2 max-w-xs text-muted">
          Guarda tus direcciones y mira tus pedidos. Pedir no exige cuenta.
        </p>
        <button
          ref={signInButtonRef}
          type="button"
          onClick={() => setAuthOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={authOpen}
          className="mt-6 inline-flex h-12 items-center rounded-full bg-blue-deep px-6 font-extrabold text-paper"
        >
          Ingresar o crear cuenta
        </button>
        <div>
          <Link
            href="/"
            className="mt-4 inline-block min-h-11 font-bold text-blue-ink underline"
          >
            Volver al menú
          </Link>
        </div>

        <AuthSheet
          open={authOpen}
          onClose={() => setAuthOpen(false)}
          returnFocusTo={signInButtonRef}
        />
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-lg px-4 pb-16 lg:max-w-4xl">
      <div className="flex items-center gap-3 py-4">
        <Link
          href="/"
          aria-label="Volver al menú"
          className="grid size-11 place-items-center rounded-full border-2 border-hair text-blue-ink"
        >
          <span aria-hidden="true">←</span>
        </Link>
        <h1 className="font-display text-2xl font-extrabold text-ink">
          Mi cuenta
        </h1>
      </div>

      {/* Profile */}
      <section className="flex items-center gap-4 rounded-2xl border-2 border-hair bg-paper p-4 shadow-[0_2px_12px_rgba(7,33,66,0.06)] sm:p-5">
        <span
          aria-hidden="true"
          className="grid size-14 shrink-0 place-items-center rounded-full bg-amber font-display text-2xl font-extrabold text-ink"
        >
          {user.name.trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-extrabold text-ink">
            {user.name}
          </p>
          <p className="text-sm text-muted">
            {user.phone} ·{" "}
            {user.provider === "google" ? "Cuenta Google" : "Celular verificado"}
          </p>
        </div>
        {confirmingSignOut ? (
          <span className="flex shrink-0 items-center gap-2 text-sm">
            <button
              type="button"
              onClick={signOut}
              className="min-h-11 font-bold text-danger underline"
            >
              Sí, salir
            </button>
            <button
              type="button"
              onClick={() => setConfirmingSignOut(false)}
              className="min-h-11 font-bold text-muted underline"
            >
              No
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmingSignOut(true)}
            className="min-h-11 shrink-0 text-sm font-bold text-muted underline"
          >
            Cerrar sesión
          </button>
        )}
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2 lg:items-start">
        {/* Orders */}
        <section>
          <h2 className="mb-3 font-display text-lg font-extrabold text-ink">
            Mis pedidos
          </h2>
          {DEMO_ORDERS.length === 0 ? (
            <div className="rounded-2xl border-2 border-hair bg-paper px-4 py-8 text-center">
              <Image
                src="/mascota.png"
                alt=""
                width={88}
                height={88}
                className="mx-auto"
              />
              <p className="mt-3 font-bold text-ink">Aún no tienes pedidos</p>
              <p className="mt-1 text-sm text-muted">
                Cuando pidas, aparecerán aquí.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {DEMO_ORDERS.map((order) => (
                <li
                  key={order.ref}
                  className="rounded-2xl border-2 border-hair bg-paper p-4 shadow-[0_2px_12px_rgba(7,33,66,0.06)]"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-display font-extrabold text-blue-ink">
                      {order.ref}
                    </span>
                    {order.status === "on_the_way" ? (
                      <span className="badge-amber text-xs">En camino</span>
                    ) : (
                      <span className="rounded-full bg-hair px-2.5 py-0.5 text-xs font-bold text-ink">
                        Entregado
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted">{order.dateLabel}</p>
                  <p className="mt-2 text-sm text-ink">{order.itemsLabel}</p>
                  <p className="mt-2 font-display font-extrabold text-ink">
                    {formatPrice(order.totalCents)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Addresses */}
        <section>
          <h2 className="mb-3 font-display text-lg font-extrabold text-ink">
            Mis direcciones
          </h2>
          <ul className="space-y-3">
            {addresses.map((a) => (
              <li
                key={a.id}
                className="flex items-start gap-3 rounded-2xl border-2 border-hair bg-paper p-4 shadow-[0_2px_12px_rgba(7,33,66,0.06)]"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-display font-bold text-ink">{a.label}</p>
                  <p className="mt-0.5 text-sm text-muted">
                    {a.address} · {zoneById(a.zoneId)?.name ?? a.zoneId}
                  </p>
                  {a.reference && (
                    <p className="mt-0.5 text-sm text-muted">↳ {a.reference}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => removeAddress(a.id)}
                  aria-label={`Quitar dirección ${a.label}`}
                  className="min-h-11 shrink-0 px-2 text-sm font-bold text-muted underline"
                >
                  Quitar
                </button>
              </li>
            ))}
          </ul>

          <button
            ref={addAddressButtonRef}
            type="button"
            onClick={() => setAddressOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={addressOpen}
            className="mt-3 flex min-h-12 w-full items-center justify-center rounded-full border-2 border-blue font-bold text-blue-ink"
          >
            + Agregar dirección
          </button>
        </section>
      </div>

      <AddressSheet
        open={addressOpen}
        onClose={() => setAddressOpen(false)}
        returnFocusTo={addAddressButtonRef}
        onSave={(input) => {
          addAddress(input);
          setAddressOpen(false);
        }}
      />
    </main>
  );
}

/** Add-address form in the same sheet pattern the rest of the app teaches. */
function AddressSheet({
  open,
  onClose,
  returnFocusTo,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  returnFocusTo?: React.RefObject<HTMLElement | null>;
  onSave: (input: Omit<SavedAddress, "id">) => void;
}) {
  const [label, setLabel] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [address, setAddress] = useState("");
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);

  function save() {
    if (label.trim().length < 2) {
      setError("Ponle un nombre: Casa, Trabajo, lo de tu tía…");
      return;
    }
    if (!zoneId) {
      setError("Elige el distrito");
      return;
    }
    if (address.trim().length < 6) {
      setError("Escribe la dirección con calle y número");
      return;
    }
    onSave({
      label: label.trim(),
      zoneId,
      address: address.trim(),
      reference: reference.trim() || undefined,
    });
    setLabel("");
    setZoneId("");
    setAddress("");
    setReference("");
    setError(null);
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Nueva dirección"
      returnFocusTo={returnFocusTo}
    >
      <div className="space-y-4 pb-2">
        <div>
          <label
            htmlFor="addr-label"
            className="mb-1 block font-display font-bold text-ink"
          >
            Nombre
          </label>
          <input
            id="addr-label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Casa, Trabajo…"
            className="min-h-12 w-full rounded-2xl border-2 border-hair px-3 outline-none transition-colors focus:border-blue"
          />
        </div>

        <div>
          <label
            htmlFor="addr-zone"
            className="mb-1 block font-display font-bold text-ink"
          >
            Distrito
          </label>
          <select
            id="addr-zone"
            value={zoneId}
            onChange={(e) => setZoneId(e.target.value)}
            className="min-h-12 w-full rounded-2xl border-2 border-hair bg-paper px-3"
          >
            <option value="">Elige tu distrito…</option>
            {ZONES.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name} — envío {formatPrice(z.fee)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="addr-street"
            className="mb-1 block font-display font-bold text-ink"
          >
            Dirección
          </label>
          <input
            id="addr-street"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            autoComplete="street-address"
            placeholder="Av. Balta 123, dpto 4"
            className="min-h-12 w-full rounded-2xl border-2 border-hair px-3 outline-none transition-colors focus:border-blue"
          />
        </div>

        <div>
          <label
            htmlFor="addr-ref"
            className="mb-1 block font-display font-bold text-ink"
          >
            Referencia (opcional)
          </label>
          <input
            id="addr-ref"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="Portón azul, frente a la bodega"
            className="min-h-12 w-full rounded-2xl border-2 border-hair px-3 outline-none transition-colors focus:border-blue"
          />
        </div>

        {error && (
          <p role="alert" className="text-sm font-bold text-danger">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={save}
          className="h-12 w-full rounded-full bg-blue-deep font-extrabold text-paper"
        >
          Guardar dirección
        </button>
      </div>
    </BottomSheet>
  );
}
