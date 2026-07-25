import type { Metadata } from "next";
import { CheckoutScreen } from "@/components/checkout/CheckoutScreen";

export const metadata: Metadata = {
  title: "Tus datos",
  robots: { index: false },
};

export default function CheckoutPage() {
  return <CheckoutScreen />;
}
