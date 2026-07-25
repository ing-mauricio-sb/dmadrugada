import { NextResponse } from "next/server";
import { CreateOrderSchema } from "@/lib/order/types";
import { computeOrder, makeOrderRef } from "@/lib/order/compute";
import { buildOrderMessage } from "@/lib/order/whatsapp";
import { openStateAt } from "@/lib/hours";
import { waLink } from "@/lib/site";
import type { Order } from "@/lib/order/types";

/**
 * Creates an order.
 *
 * Node runtime, not Edge: signature verification for gateway webhooks needs
 * Node crypto, and keeping every payment-adjacent route on one runtime avoids
 * surprises later.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  // Reject anything that isn't a same-origin JSON post. Cheap CSRF hardening
  // for a route that has no session yet but will grow one.
  if (request.headers.get("content-type")?.includes("application/json") !== true) {
    return NextResponse.json(
      { error: "Content-Type inválido." },
      { status: 415 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido." }, { status: 400 });
  }

  // Opening hours are enforced here too, not only in the UI. The client's
  // clock is a courtesy; this one is the rule — same principle already applied
  // to prices. `openStateAt` resolves against Lima time, not the caller's.
  if (!openStateAt(new Date()).isOpen) {
    return NextResponse.json(
      { error: "Estamos cerrados. Atendemos de 9:00 PM a 4:30 AM." },
      { status: 409 },
    );
  }

  const parsed = CreateOrderSchema.safeParse(body);
  if (!parsed.success) {
    // Surface the first message only: the rest is noise for the customer.
    const first = parsed.error.issues[0];
    return NextResponse.json(
      { error: first?.message ?? "Revisa los datos del pedido." },
      { status: 400 },
    );
  }

  // Prices are recomputed here from the live catalog. Whatever the client
  // believed an item cost is irrelevant — it was never sent.
  const result = computeOrder(parsed.data);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 409 });
  }

  const order: Order = {
    ...result.order,
    id: crypto.randomUUID(),
    ref: makeOrderRef(),
    status: "awaiting_payment",
    createdAt: new Date().toISOString(),
  };

  // TODO(POS): persist the order and POST it to the POS API once available.
  // Until then WhatsApp is the order sink, exactly as in v1.
  const waUrl = waLink(buildOrderMessage(order));

  return NextResponse.json(
    { ref: order.ref, total: order.total, waUrl },
    { status: 201, headers: { "Cache-Control": "private, no-store" } },
  );
}
