"use client";

import { BottomSheet } from "@/components/ui/BottomSheet";

/**
 * Consent panel — legally load-bearing, not decorative UX.
 *
 * Voice is biometric data under Ley 29733; the DS 016-2024-JUS reinforces its
 * treatment. This panel MUST appear before the first getUserMedia, never
 * after. Each bullet is a distinct legal disclosure: AI status, purpose, no
 * audio recording, retention, international transfer, right to hang up.
 *
 * Bump CONSENT_VERSION whenever the text below changes — stored acceptances
 * of an older text stop counting and the panel asks again.
 */
export const CONSENT_VERSION = 1;

const STORAGE_KEY = "dmadrugada-voice-consent";

type StoredConsent = { version: number; acceptedAt: string };

export function hasVoiceConsent(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<StoredConsent>;
    return parsed.version === CONSENT_VERSION;
  } catch {
    return false;
  }
}

export function storeVoiceConsent(): void {
  try {
    const value: StoredConsent = {
      version: CONSENT_VERSION,
      acceptedAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Private mode with no storage: the panel will simply ask again next time.
  }
}

const POINTS = [
  "Es una inteligencia artificial, no una persona.",
  "Escucha lo que dices para ayudarte con tu pedido.",
  "No guardamos el audio de la conversación.",
  "Guardamos el texto por 90 días para mejorar el servicio.",
  "El procesamiento ocurre fuera del Perú.",
  "Puedes colgar cuando quieras.",
];

export function VoiceConsent({
  open,
  onAccept,
  onDecline,
}: {
  open: boolean;
  onAccept: () => void;
  onDecline: () => void;
}) {
  return (
    <BottomSheet
      open={open}
      onClose={onDecline}
      title="Vas a hablar con un asistente de inteligencia artificial"
    >
      <ul className="space-y-2 text-sm text-ink">
        {POINTS.map((point) => (
          <li key={point} className="flex gap-2">
            <span aria-hidden="true" className="text-blue-ink">
              ·
            </span>
            {point}
          </li>
        ))}
      </ul>

      <div className="mt-5 grid gap-2 pb-2">
        <button
          type="button"
          onClick={onAccept}
          className="h-12 rounded-full bg-blue-deep font-extrabold text-paper"
        >
          Entiendo, hablar
        </button>
        <button
          type="button"
          onClick={onDecline}
          className="h-12 rounded-full border-2 border-hair font-bold text-ink"
        >
          Mejor no
        </button>
      </div>
    </BottomSheet>
  );
}
