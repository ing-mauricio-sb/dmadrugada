import type { Metadata } from "next";
import { CartScreen } from "@/components/cart/CartScreen";

export const metadata: Metadata = {
  title: "Tu pedido",
  robots: { index: false },
};

export default function CartPage() {
  return <CartScreen />;
}
