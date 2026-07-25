import { formatPrice } from "@/lib/catalog/pricing";
import { METHOD_LABELS } from "@/lib/payments/types";
import type { Order } from "./types";

/**
 * Formats an order as a WhatsApp message.
 *
 * Keeps v1's layout — the owner already reads orders in this shape — and nests
 * the modifiers underneath each line, which v1 had no way to express.
 */
export function buildOrderMessage(order: Order): string {
  const lines = order.lines.flatMap((line) => {
    const out = [
      `• ${line.qty} × ${line.productName} — ${formatPrice(line.lineTotal)}`,
    ];
    if (line.optionsLabel) out.push(`   ↳ ${line.optionsLabel}`);
    if (line.note) out.push(`   ↳ 📝 ${line.note}`);
    return out;
  });

  const parts = [
    "🌙 *Nuevo pedido — D'Madrugada*",
    `Código: *${order.ref}*`,
    "",
    "🧾 *Mi pedido:*",
    ...lines,
    "",
    `💰 Subtotal: ${formatPrice(order.subtotal)}`,
    `🛵 Envío (${order.zoneName}): ${formatPrice(order.deliveryFee)}`,
    `✅ *Total: ${formatPrice(order.total)}*`,
    "",
    `💳 Pago: ${METHOD_LABELS[order.paymentMethod]}`,
    "",
    `👤 Nombre: ${order.delivery.name}`,
    `📱 Celular: ${order.delivery.phone}`,
    `📮 Distrito: ${order.zoneName}`,
    `📍 Dirección: ${order.delivery.address}`,
  ];

  if (order.delivery.reference) {
    parts.push(`📝 Referencia: ${order.delivery.reference}`);
  }
  if (order.delivery.lat != null && order.delivery.lng != null) {
    parts.push(
      `🗺️ Ubicación: https://www.google.com/maps/search/?api=1&query=${order.delivery.lat},${order.delivery.lng}`,
    );
  }

  parts.push("", "¡Gracias! 🙌");
  return parts.join("\n");
}
