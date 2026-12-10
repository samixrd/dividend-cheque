import type { Metadata } from "next";
import "./globals.css";
import "./cheque.css";
import { TooltipProvider } from "@/components/ui/tooltip";

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://dividend-cheque.vercel.app";
const DESCRIPTION =
  "Paste a Solana wallet. Dividend Cheque shows your confirmed holder rewards (e.g. NVDAx from StonkFun coins), valued at the moment they arrived with CoinGecko data, next to your trading PnL.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Dividend Cheque — Your token rewards. Accounted for.",
    template: "%s · Dividend Cheque",
  },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "Dividend Cheque",
    title: "Dividend Cheque — Your token rewards. Accounted for.",
    description: DESCRIPTION,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "Dividend Cheque — Your token rewards. Accounted for.",
    description: DESCRIPTION,
  },
  robots: { index: true, follow: true },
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
