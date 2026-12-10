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
await new Promise((r) => setTimeout(r, 3000));
await page.emulateMediaType("print");
const info = await page.evaluate(() => {
  const el = document.querySelector('[data-slot="dialog-content"]');
  const hits = [];
  for (const sheet of document.styleSheets) {
    let rules;
    try { rules = sheet.cssRules; } catch { continue; }
    const walk = (list) => {
      for (const rule of list || []) {
        if (rule.cssRules) { walk(rule.cssRules); continue; }
        const txt = rule.cssText || "";
        try {
          if (txt.includes("translate") && rule.selectorText && el.matches(rule.selectorText)) {
            hits.push(txt.slice(0, 240));
          }
        } catch {}
      }
    };
    walk(rules);
  }
  return { className: el.className, inlineStyle: el.getAttribute("style"), rules: hits.slice(0, 8) };
});
console.log("class:", info.className);
console.log("inline:", info.inlineStyle);
for (const r of info.rules) console.log("RULE:", r);
await browser.close();
