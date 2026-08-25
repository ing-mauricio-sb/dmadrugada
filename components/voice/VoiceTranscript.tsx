"use client";

import { useEffect, useRef } from "react";

import type {
  TranscriptEntry,
  VoiceStatus,
} from "@/lib/voice/adapters/elevenlabs";

/**
 * Live transcript panel.
 *
 * Legally load-bearing detail: the "IA" badge stays visible for the whole
 * call (doc 09 §3.2 — users who discover mid-conversation that they were
 * talking to a machine react far worse than those who knew from second one).
 *
 * It also hosts the WhatsApp hand-off button from escalate_to_human:
 * window.open from a tool callback is not a user gesture and popup blockers
 * eat it, so the reliable path is a visible button the customer taps.
 *
 * NOT a live region — the toast channel already announces actions; a second
 * one would make screen readers hear everything twice.
 */

const STATUS_COPY: Record<VoiceStatus, string> = {
  idle: "Llamada terminada",
  connecting: "Conectando…",
  listening: "Te escucho",
  speaking: "Hablando",
};

export function VoiceTranscript({
  entries,
  status,
  escalationUrl,
  onDismiss,
}: {
  entries: TranscriptEntry[];
  status: VoiceStatus;
  escalationUrl: string | null;
  onDismiss: () => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries.length]);

  return (
    <section
      aria-label="Conversación con el asistente"
      className="fixed right-3 z-30 flex w-[min(20rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border-2 border-hair bg-paper shadow-[0_10px_32px_rgba(7,33,66,0.25)]"
      style={{
        bottom:
          "calc(env(safe-area-inset-bottom) + var(--fab-lift, 0.75rem) + 4.25rem)",
      }}
    >
      <header className="flex items-center gap-2 border-b-2 border-hair px-3 py-2">
        <span className="rounded-full bg-blue-deep px-2 py-0.5 text-[0.65rem] font-extrabold tracking-wide text-paper uppercase">
          IA
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-bold text-ink">
          Asistente D&apos;Madrugada
        </span>
        <span className="shrink-0 text-xs font-medium text-muted">
          {STATUS_COPY[status]}
        </span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Ocultar transcripción"
          className="grid size-7 shrink-0 place-items-center rounded-full text-muted hover:bg-hair"
        >
          <span aria-hidden="true">×</span>
        </button>
      </header>

      <div
        ref={scrollRef}
        className="flex max-h-56 flex-col gap-1.5 overflow-y-auto px-3 py-2"
      >
        {entries.length === 0 ? (
          <p className="py-2 text-center text-xs text-muted">
            Habla con confianza, aquí aparece la conversación.
          </p>
        ) : (
          entries.map((entry, i) => (
            <p
              key={i}
              className={`max-w-[85%] rounded-xl px-2.5 py-1.5 text-sm leading-snug ${
                entry.source === "user"
                  ? "self-end bg-blue-deep text-paper"
                  : "self-start bg-sky text-ink"
              }`}
            >
              {entry.text}
            </p>
          ))
        )}
      </div>

      {escalationUrl && (
        <div className="border-t-2 border-hair p-2">
          <a
            href={escalationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-11 items-center justify-center rounded-full bg-wa text-sm font-extrabold text-ink"
          >
            Seguir en WhatsApp
          </a>
        </div>
      )}
    </section>
  );
}
