/**
 * Responsive audit: real viewport emulation via puppeteer-core + installed Chrome.
 * For each width: landing + dashboard(demo wallet) + dashboard(empty).
 * Reports horizontal overflow (document scrollWidth + offending elements) and
 * captures above-fold screenshots (+ full-page landing at key widths).
 * Usage: node scripts/responsive-audit.mjs [baseUrl] [widths comma-list]
 */
import puppeteer from "puppeteer-core";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = (process.argv[2] || "http://localhost:3102").replace(/\/$/, "");
const WIDTHS = (process.argv[3] || "320,360,375,390,414,430,640,768,820,1024,1280,1366,1440,1600,1920")
  .split(",").map(Number);
const DEMO = "4EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5";
const KEY_FULL = new Set([320, 390, 768, 1024, 1440, 1920]);
const CHROME = process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

mkdirSync("responsive-shots", { recursive: true });

const OVERFLOW_FN = `(() => {
  const vw = window.innerWidth;
  const bad = [];
  const els = document.querySelectorAll('body *');
  const contained = (el) => {
    let p = el.parentElement;
    while (p && p !== document.body) {
      const ox = getComputedStyle(p).overflowX;
      if (ox === 'auto' || ox === 'scroll') {
        const pr = p.getBoundingClientRect();
        if (pr.right <= vw + 2 && pr.left >= -2) return true; // deliberate scroll container inside viewport
      }
      p = p.parentElement;
    }
    return false;
  };
  for (const el of els) {
    if (contained(el)) continue;
    const r = el.getBoundingClientRect();
    if (!r || r.width === 0) continue;
    if (r.right > vw + 2 || r.left < -2) {
      const cs = getComputedStyle(el);
      if (cs.position === 'fixed' && r.width >= vw) continue; // full-bleed fixed layers
      bad.push({
        tag: el.tagName.toLowerCase(),
        cls: (el.className && el.className.baseVal !== undefined ? '' : String(el.className || '')).slice(0, 90),
        right: Math.round(r.right), left: Math.round(r.left), w: Math.round(r.width),
        text: (el.children.length === 0 ? (el.textContent || '').trim().slice(0, 40) : ''),
      });
    }
  }
  bad.sort((a, b) => b.right - a.right);
  return {
    vw,
    scrollW: Math.max(document.documentElement.scrollWidth, document.body ? document.body.scrollWidth : 0),
    offenders: bad.slice(0, 12),
  };
})()`;

async function auditPage(page, width, label, url, shotName, fullPage = false) {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 120000 });
  // Let fonts/layout settle, and for dashboard demo wait for cheque headline.
  try {
    await page.waitForFunction(
      () => document.body && document.body.innerText.length > 200,
      { timeout: 30000 }
    );
  } catch {}
  if (label.includes("demo")) {
    try {
      await page.waitForFunction(
        () => document.body.innerText.includes("IN NVDAX") || document.body.innerText.includes("No confirmed rewards"),
        { timeout: 120000 }
      );
    } catch {}
  }
  await new Promise((r) => setTimeout(r, 1200));
  const report = await page.evaluate(OVERFLOW_FN);
  await page.screenshot({ path: `responsive-shots/${shotName}.png`, fullPage });
  const overflow = report.scrollW > width + 2 || report.offenders.length > 0;
  console.log(`${overflow ? "OVERFLOW" : "ok      "} ${label} @${width}px scrollW=${report.scrollW}` +
    (report.offenders.length ? ` offenders=${JSON.stringify(report.offenders.slice(0, 4))}` : ""));
  return { width, label, ...report, overflow };
}

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars"],
});
const page = await browser.newPage();
const results = [];

for (const w of WIDTHS) {
  const height = w < 640 ? 780 : 950;
  await page.setViewport({ width: w, height, deviceScaleFactor: 1 });
  results.push(await auditPage(page, w, "landing", `${BASE}/`, `L-${w}`));
  if (KEY_FULL.has(w)) {
    results.push(await auditPage(page, w, "landing-full", `${BASE}/`, `L-${w}-full`, true));
  }
  results.push(await auditPage(page, w, "dashboard-demo", `${BASE}/dashboard?w=${DEMO}&days=30`, `D-${w}`));
  results.push(await auditPage(page, w, "dashboard-empty", `${BASE}/dashboard`, `DE-${w}`));
}
await browser.close();
writeFileSync("responsive-shots/audit.json", JSON.stringify(results, null, 2));
const bad = results.filter((r) => r.overflow);
console.log(`\n${results.length - bad.length}/${results.length} page-widths clean; ${bad.length} with overflow.`);
for (const b of bad) console.log(` - ${b.label} @${b.width}: scrollW=${b.scrollW} top=${b.offenders[0] ? JSON.stringify(b.offenders[0]) : ""}`);
process.exit(0);
