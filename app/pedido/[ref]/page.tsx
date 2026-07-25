import type { Metadata } from "next";
import { OrderConfirmation } from "@/components/checkout/OrderConfirmation";

export const metadata: Metadata = {
  title: "Pedido confirmado",
  robots: { index: false },
};

/** In Next 16 both `params` and `searchParams` are promises. */
export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ ref: string }>;
  searchParams: Promise<{ wa?: string }>;
}) {
  const { ref } = await params;
  const { wa } = await searchParams;

  return <OrderConfirmation orderRef={ref} waUrl={wa} />;
}
