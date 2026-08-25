import { NextResponse } from "next/server";
import { z } from "zod";

import { buildSessionVariables } from "@/lib/voice/session-context";

/**
 * Opens a voice session: asks ElevenLabs for a signed URL and computes the
 * contextual first message + dynamic variables for the agent prompt.
 *
 * Node runtime, same convention as /api/orders (payment-adjacent routes stay
 * on one runtime). The API key lives HERE only — the browser receives a
 * short-lived signed URL, never a credential.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Everything the client sends is SPEECH CONTEXT, not authority. subtotalCents
 * is formatted for the ear; the amount actually charged always comes from
 * computeOrder() at confirmation time. A liar here can only make the agent
 * greet them wrong.
 */
const SessionRequestSchema = z
  .object({
    page: z.enum(["menu", "carrito", "checkout", "confirmacion", "cuenta"]),
    cartCount: z.int().min(0).max(999),
    subtotalCents: z.int().min(0).max(10_000_000),
    itemsResumen: z.string().max(200).optional(),
  })
  .strict();

const UNAVAILABLE = NextResponse.json(
  // One opaque payload for every internal reason (kill switch, missing key,
  // missing agent id): the caller has no business knowing which one it is.
  { error: "voice_unavailable" },
  { status: 503, headers: { "Cache-Control": "private, no-store" } },
);

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.includes("application/json") !== true) {
    return NextResponse.json({ error: "Content-Type inválido." }, { status: 415 });
  }

  if (process.env.VOICE_ENABLED !== "true") return UNAVAILABLE;

  const apiKey = process.env.ELEVENLABS_API_KEY;
  const agentId = process.env.ELEVENLABS_AGENT_ID;
  if (!apiKey || !agentId) return UNAVAILABLE;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido." }, { status: 400 });
  }

  const parsed = SessionRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  // The server owns the clock (Lima), the greeting and every spoken amount.
  const { firstMessage, dynamicVariables } = buildSessionVariables(
    parsed.data,
    new Date(),
  );

  let signedUrl: string;
  try {
    const upstream = await fetch(
      `https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(agentId)}`,
      {
        headers: { "xi-api-key": apiKey },
        cache: "no-store",
        signal: AbortSignal.timeout(5_000),
      },
    );
    if (!upstream.ok) {
      console.error(`voice/session: ElevenLabs answered ${upstream.status}`);
      return NextResponse.json(
        { error: "voice_unavailable" },
        { status: 502, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    const data: unknown = await upstream.json();
    const url = (data as { signed_url?: unknown }).signed_url;
    if (typeof url !== "string" || !url.startsWith("wss://")) {
      console.error("voice/session: unexpected signed-url payload");
      return NextResponse.json(
        { error: "voice_unavailable" },
        { status: 502, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    signedUrl = url;
  } catch (error) {
    console.error("voice/session: ElevenLabs unreachable", error);
    return NextResponse.json(
      { error: "voice_unavailable" },
      { status: 502, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  return NextResponse.json(
    { signedUrl, firstMessage, dynamicVariables },
    // A signed URL is a bearer credential with a short life: never cacheable.
    { status: 200, headers: { "Cache-Control": "private, no-store" } },
  );
}
