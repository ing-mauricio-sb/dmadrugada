"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useAuth } from "@/lib/auth/store";
import { AuthSheet } from "@/components/auth/AuthSheet";

/**
 * Header account entry point.
 *
 * Signed out: a quiet person-icon button that opens the AuthSheet. Signed in:
 * the user's initial in an amber chip — the same pill language as the cart
 * count — linking to /cuenta. Until the session hydrates from localStorage a
 * fixed-size placeholder holds the space, so the header never jumps.
 */
export function AccountButton() {
  const { user, hydrated } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  if (!hydrated) {
    return (
      <span
        aria-hidden="true"
        className="block size-11 rounded-full border-2 border-hair"
      />
    );
  }

  if (user) {
    return (
      <Link
        href="/cuenta"
        aria-label={`Mi cuenta (${user.name})`}
        className="flex items-center gap-2"
      >
        <span className="grid size-11 place-items-center rounded-full bg-amber font-display text-lg font-extrabold text-ink">
          {user.name.trim().charAt(0).toUpperCase()}
        </span>
        <span className="hidden text-sm font-bold text-ink sm:inline">
          {user.name.split(" ")[0]}
        </span>
      </Link>
    );
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setAuthOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={authOpen}
        aria-label="Ingresar o crear cuenta"
        className="flex items-center gap-2"
      >
        <span className="grid size-11 place-items-center rounded-full border-2 border-hair text-blue-ink">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5" />
          </svg>
        </span>
        <span className="hidden text-sm font-bold text-ink sm:inline">
          Ingresar
        </span>
      </button>

      <AuthSheet
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        returnFocusTo={buttonRef}
      />
    </>
  );
}
