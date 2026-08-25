"use client";

import { useEffect, useRef, useState } from "react";
import { Logo } from "./Logo";
import { OpenBadge } from "./OpenBadge";
import { AccountButton } from "./AccountButton";
import { CONTAINER, CONTAINER_PAD } from "@/lib/layout";
import { openStateAt, orderingPolicy, humanizeMinutes } from "@/lib/hours";
import {
  SERVICE_AREAS,
  defaultArea,
  etaText,
  type ServiceArea,
} from "@/lib/service-areas";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { formatPrice } from "@/lib/catalog/pricing";

/**
 * Compact header + context strip.
 *
 * Deliberately not a hero: the menu has to be the first thing on screen. Brand
 * identity is carried by the mascot, the wordmark and the colour, not by a
 * screenful of marketing the user must scroll past to order.
 *
 * The strip spells out what each number means ("Entrega", "Horario de
 * atención") instead of stacking bare values, and separates them with rules
 * rather than dot characters — a middot between two times reads as part of the
 * time.
 */
export function ContextBar() {
  const [notice, setNotice] = useState<string | null>(null);
  const [hoursOpen, setHoursOpen] = useState(false);
  const hoursButtonRef = useRef<HTMLButtonElement>(null);

  const area = defaultArea();

  useEffect(() => {
    const update = () => {
      const policy = orderingPolicy(openStateAt(new Date(), area));
      setNotice(policy.notice || null);
    };
    update();
    const id = setInterval(update, 60_000);
    return () => clearInterval(id);
  }, [area]);

  return (
    <header>
      <div
        className={`${CONTAINER} ${CONTAINER_PAD} flex items-center justify-between gap-3 py-3`}
      >
        <Logo />
        <span className="flex items-center gap-3">
          <OpenBadge />
          <AccountButton />
        </span>
      </div>

      <div className="border-y-2 border-hair bg-sky">
        <div
          className={`${CONTAINER} ${CONTAINER_PAD} flex flex-wrap items-center gap-y-1 py-2 text-sm`}
        >
          <span className="flex items-center gap-1.5 pr-3 font-bold text-ink">
            <span aria-hidden="true">🛵</span>
            Delivery en {area.city}
          </span>

          <Divider />

          <span className="px-3 text-ink">
            <span className="text-muted">Entrega:</span>{" "}
            <span className="font-bold">{etaText(area)}</span>
          </span>

          <Divider />

          {/* A button, not static text: the schedule differs per city and the
              list grows as the business expands. */}
          <button
            id="hours-info"
            ref={hoursButtonRef}
            type="button"
            onClick={() => setHoursOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={hoursOpen}
            className="flex min-h-11 items-center gap-1 rounded-full px-3 text-ink underline decoration-hair underline-offset-4 hover:decoration-blue"
          >
            <span className="text-muted">Horario de atención:</span>
            <span className="font-bold">{area.hoursText}</span>
            <span aria-hidden="true" className="text-blue-ink">
              ▾
            </span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="bg-cream">
          <p
            className={`${CONTAINER} ${CONTAINER_PAD} py-2 text-sm font-bold text-ink`}
          >
            {notice}
          </p>
        </div>
      )}

      <BottomSheet
        open={hoursOpen}
        onClose={() => setHoursOpen(false)}
        title="Horarios y cobertura"
        returnFocusTo={hoursButtonRef}
      >
        <ul className="divide-y-2 divide-hair pb-2">
          {SERVICE_AREAS.map((serviceArea) => (
            <AreaRow key={serviceArea.id} area={serviceArea} />
          ))}
        </ul>

        <p className="pt-3 text-sm text-muted">
          Los tiempos de entrega son referenciales y dependen de tu zona.
        </p>
      </BottomSheet>
    </header>
  );
}

/** Vertical rule between context items. Hidden when the row wraps. */
function Divider() {
  return (
    <span
      aria-hidden="true"
      className="hidden h-4 w-px shrink-0 bg-hair sm:block"
    />
  );
}

function AreaRow({ area }: { area: ServiceArea }) {
  const [state, setState] = useState<ReturnType<typeof openStateAt> | null>(
    null,
  );

  // Per-area clock, resolved after mount for the same reason as OpenBadge: the
  // answer depends on the visitor's moment, not the server's.
  useEffect(() => {
    const update = () => setState(openStateAt(new Date(), area));
    update();
    const id = setInterval(update, 60_000);
    return () => clearInterval(id);
  }, [area]);

  const minFee = Math.min(...area.zones.map((z) => z.fee));

  return (
    <li className="py-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-lg font-bold text-ink">
          {area.city}
          <span className="ml-2 text-sm font-medium text-muted">
            {area.region}
          </span>
        </h3>

        {state &&
          (state.isOpen ? (
            <span className="badge-amber shrink-0 text-xs">Abierto</span>
          ) : (
            <span className="shrink-0 rounded-full bg-hair px-2.5 py-0.5 text-xs font-bold text-ink">
              Abre en {humanizeMinutes(state.minutesUntilChange)}
            </span>
          ))}
      </div>

      <dl className="mt-1 grid gap-x-3 gap-y-0.5 text-sm sm:grid-cols-[auto_1fr]">
        <dt className="text-muted">Horario</dt>
        <dd className="font-bold text-ink">{area.hoursText}</dd>

        <dt className="text-muted">Entrega</dt>
        <dd className="font-bold text-ink">{etaText(area)}</dd>

        <dt className="text-muted">Envío</dt>
        <dd className="font-bold text-ink">
          desde {formatPrice(minFee)} · {area.zones.length} zonas
        </dd>
      </dl>
    </li>
  );
}
