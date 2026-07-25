"use client";

import { useEffect } from "react";

/**
 * Route-level error boundary.
 *
 * Shows a way out rather than a stack trace: the visitor is hungry at 2 AM,
 * not debugging. Their cart is untouched in localStorage, so retrying costs
 * them nothing — that is worth saying out loud.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // TODO(observability): forward to a real error reporter once one exists.
    console.error("[dmadrugada]", error);
  }, [error]);

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-16 text-center">
      <h1 className="font-display text-2xl font-extrabold text-ink">
        Algo se nos quemó en la cocina
      </h1>
      <p className="mt-2 text-muted">
        Tuvimos un problema al cargar esta página. Tu pedido sigue guardado.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 h-12 rounded-full bg-blue-deep px-6 font-extrabold text-paper"
      >
        Reintentar
      </button>
    </div>
  );
}
