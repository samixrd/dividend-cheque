import type { Metadata } from "next";
import "./globals.css";
import "./cheque.css";
import { TooltipProvider } from "@/components/ui/tooltip";

export const metadata: Metadata = {
  title: "Dividend Cheque — see what your memecoin really paid you",
  description:
    "Paste a Solana wallet. Dividend Cheque shows your confirmed holder rewards (e.g. NVDAx from StonkFun coins), valued at the moment they arrived with CoinGecko data, next to your trading PnL.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}
