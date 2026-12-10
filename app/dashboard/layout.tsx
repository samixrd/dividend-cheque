import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard",
  description:
    "Analyze a Solana wallet: confirmed token rewards valued at receipt, payout history with classification evidence, and wallet-wide CoinGecko PnL with gated offset.",
  alternates: { canonical: "/dashboard" },
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
