import type { Metadata } from "next";
import { AccountScreen } from "@/components/account/AccountScreen";

export const metadata: Metadata = {
  title: "Mi cuenta",
  robots: { index: false },
};

export default function AccountPage() {
  return <AccountScreen />;
}
