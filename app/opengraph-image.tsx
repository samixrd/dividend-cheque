import { ImageResponse } from "next/og";

export const alt = "Dividend Cheque — reward accounting for Solana";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", backgroundColor: "#f7f5f0",
          padding: "64px 72px", fontFamily: "Georgia, serif", color: "#182333",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <span style={{ fontSize: 20, letterSpacing: 6, fontFamily: "monospace" }}>DIVIDEND CHEQUE</span>
            <span style={{ fontSize: 18, fontFamily: "monospace", color: "#73736d" }}>STATEMENT · SOLANA</span>
          </div>
          <div style={{ borderTop: "3px solid #182333" }} />
          <div style={{ borderTop: "1px solid #a78b58", marginTop: 4 }} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 22, letterSpacing: 5, color: "#a78b58", fontFamily: "monospace" }}>CONFIRMED REWARDS RECEIVED</span>
            <span style={{ fontSize: 150, lineHeight: 1, marginTop: 12 }}>
              Rewards received.
            </span>
            <span style={{ fontSize: 150, lineHeight: 1, fontStyle: "italic" }}>Returns revealed.</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", borderTop: "1px solid #e4e0d7", paddingTop: 24 }}>
            <span style={{ fontSize: 24, fontFamily: "monospace", color: "#5f5f58" }}>VALUED AT RECEIPT · COINGECKO DATA</span>
            <span style={{ fontSize: 24, fontFamily: "monospace", color: "#5f5f58" }}>dividend-cheque.vercel.app</span>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
