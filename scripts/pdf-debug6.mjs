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
await new Promise((r) => setTimeout(r, 3500));
await page.emulateMediaType("print");
const lines = await page.evaluate(() => {
  const out = [];
  let el = document.querySelector("#statement-doc");
  while (el && el !== document.body) {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    out.push(`${el.tagName.toLowerCase()} slot=${el.getAttribute("data-slot") || ""} role=${el.getAttribute("role") || ""} pos=${cs.position} translate=${cs.translate} transform=${cs.transform} twx=${cs.getPropertyValue("--tw-translate-x")} twy=${cs.getPropertyValue("--tw-translate-y")} x=${Math.round(r.x)} y=${Math.round(r.y)} w=${Math.round(r.width)}`);
    el = el.parentElement;
  }
  return out;
});
for (const l of lines) console.log(l);
await browser.close();
