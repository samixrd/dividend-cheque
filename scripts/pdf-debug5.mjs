import puppeteer from "puppeteer-core";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--disable-gpu"] });
const page = await browser.newPage();
await page.goto("http://localhost:3102/dashboard?w=4eCzkfXvwr5FitCbKtsnnaZx3X1HyXeeQoLj3TXG6WLA&days=30", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForFunction(() => document.body.innerText.includes("Your reward cheque"), { timeout: 120000, polling: 500 });
await page.evaluate(() => {
  const b = [...document.querySelectorAll("button")].find((x) => x.textContent.includes("Generate Reward Statement"));
  b.scrollIntoView(); b.click();
});
await page.waitForFunction(() => Boolean(document.querySelector("#statement-doc")), { timeout: 60000, polling: 500 });
await new Promise((r) => setTimeout(r, 4000)); // stream appendix fetch settle
await page.emulateMediaType("print");
const info = await page.evaluate(() => {
  const chain = [];
  let el = document.querySelector("#statement-doc");
  while (el && el !== document.body) {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    chain.push({
      tag: el.tagName.toLowerCase(),
      id: el.id || "",
      slot: el.getAttribute("data-slot") || "",
      radixPortal: el.hasAttribute("data-radix-portal") ? "portal" : "",
      role: el.getAttribute("role") || "",
      pos: cs.position, transform: cs.transform, translate: cs.translate,
      left: cs.left, top: cs.top, width: cs.width, maxWidth: cs.maxWidth, marginLeft: cs.marginLeft,
      rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      display: cs.display,
    });
    el = el.parentElement;
  }
  return { vw: window.innerWidth, chain };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
