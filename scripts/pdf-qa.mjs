/**
 * PDF QA: drive production, open Reward Statement for the verified-lineage wallet,
 * capture the exact /api/cheque response, download CSV/JSON, and print to PDF.
 * Output: qa-output/statement.pdf + qa-output/*.csv/*.json + qa-output/api-response.json
 */
import puppeteer from "puppeteer-core";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = (process.argv[2] || "https://dividend-cheque.vercel.app").replace(/\/$/, "");
const WALLET = "4eCzkfXvwr5FitCbKtsnnaZx3X1HyXeeQoLj3TXG6WLA";
const CHROME = process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
mkdirSync("qa-output", { recursive: true });

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--disable-gpu"] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1000 });

// Capture the exact API response the statement is generated from.
let apiJson = null;
page.on("response", async (res) => {
  if (res.url().includes("/api/cheque?")) {
    try { apiJson = await res.json(); } catch {}
  }
});

// Route downloads (CSV/JSON blobs) to qa-output
const cdp = await page.createCDPSession();
await cdp.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: `${process.cwd()}\\qa-output` });

await page.goto(`${BASE}/dashboard?w=${WALLET}&days=30`, { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForFunction(() => document.body.innerText.includes("Your reward cheque") && document.body.innerText.includes("Generate Reward Statement"), { timeout: 180000, polling: 500 });
console.log("cheque loaded; api captured:", Boolean(apiJson));
if (apiJson) writeFileSync("qa-output/api-response.json", JSON.stringify(apiJson, null, 2));

const clickText = async (text, tag = "button") => page.evaluate((t, tg) => {
  const el = [...document.querySelectorAll(tg)].find((x) => x.textContent.includes(t));
  if (!el) return false;
  el.scrollIntoView();
  el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  el.click();
  return true;
}, text, tag);

console.log("open statement:", await clickText("Generate Reward Statement"));
await page.waitForFunction(() => document.body.innerText.includes("Reward Activity Statement"), { timeout: 60000, polling: 500 });
// Wait for stream appendix fetch (snapshot badge) to settle, max 40s.
try {
  await page.waitForFunction(() => document.body.innerText.includes("Protocol-wide snapshot"), { timeout: 40000, polling: 500 });
  console.log("stream appendix loaded");
} catch { console.log("WARN: stream appendix not detected within timeout"); }
await new Promise((r) => setTimeout(r, 1500));

console.log("csv click:", await clickText("CSV records"));
await new Promise((r) => setTimeout(r, 2000));
console.log("json click:", await clickText("JSON evidence manifest"));
await new Promise((r) => setTimeout(r, 2000));

const pdfPath = "qa-output/statement.pdf";
// Mirror the Print button handler: move statement out of the dialog subtree first.
await page.evaluate(() => {
  const doc = document.getElementById("statement-doc");
  if (doc) document.body.appendChild(doc);
});
await page.pdf({ path: pdfPath, format: "A4", printBackground: true, preferCSSPageSize: true });
console.log("PDF written:", pdfPath);

// Also capture print-media screenshot of the statement doc for visual check
await page.emulateMediaType("print");
await page.screenshot({ path: "qa-output/statement-printshot.png" });
await browser.close();
console.log("done");
