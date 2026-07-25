import { z } from "zod";
import type { Money } from "@/lib/catalog/types";
import type { PaymentMethodId } from "@/lib/payments/types";
import { LIMITS } from "@/lib/limits";

/**
 * Order domain.
 *
 * The client sends intent (which product, how many, which options). It never
 * sends money. Every amount on an Order is computed on the server from the
 * live catalog — the single most important rule in this codebase.
 */

export const OrderItemInputSchema = z.object({
  productId: z.string().min(1).max(64),
  qty: z.number().int().min(1).max(LIMITS.MAX_LINE_QTY),
  selections: z
    .array(
      z.object({
        groupId: z.string().min(1).max(64),
        optionId: z.string().min(1).max(64),
        qty: z.number().int().min(1).max(LIMITS.MAX_OPTION_QTY),
      }),
    )
    .max(LIMITS.MAX_SELECTIONS_PER_LINE),
  note: z.string().trim().max(LIMITS.MAX_NOTE_LENGTH).optional(),
});

export const DeliveryInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z
    .string()
    .trim()
    .regex(/^9\d{8}$/, "Ingresa un celular peruano de 9 dígitos"),
  zoneId: z.string().min(1).max(64),
  address: z.string().trim().min(6).max(200),
  reference: z.string().trim().max(200).optional(),
  // Optional on purpose: requiring a map pin is the single worst piece of
  // friction in v1. Coordinates help the courier when present, nothing more.
  lat: z.number().min(-18.5).max(-0.03).optional(),
  lng: z.number().min(-81.5).max(-68.6).optional(),
});

export const CreateOrderSchema = z.object({
  items: z.array(OrderItemInputSchema).min(1).max(LIMITS.MAX_CART_LINES),
  delivery: DeliveryInputSchema,
  paymentMethod: z.enum([
    "manual_yape",
    "cash_on_delivery",
    "yape_otp",
    "card",
  ]),
});

export type OrderItemInput = z.infer<typeof OrderItemInputSchema>;
export type DeliveryInput = z.infer<typeof DeliveryInputSchema>;
export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;

/** A priced line, with the product name snapshotted for the receipt. */
export type OrderLine = {
  productId: string;
  productName: string;
  qty: number;
  unitPrice: Money;
  lineTotal: Money;
  /** Human-readable options, already resolved: "BBQ · Papas fritas". */
  optionsLabel: string;
  note?: string;
};

export type OrderStatus =
  | "draft"
  | "awaiting_payment"
  | "confirmed"
  | "cancelled";

export type Order = {
  id: string;
  /** Short human reference shown to the customer: "DM-4F2A". */
  ref: string;
  status: OrderStatus;
  lines: OrderLine[];
  subtotal: Money;
  deliveryFee: Money;
  total: Money;
  delivery: DeliveryInput;
  zoneName: string;
  paymentMethod: PaymentMethodId;
  createdAt: string;
};
