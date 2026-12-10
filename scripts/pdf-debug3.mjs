import puppeteer from "puppeteer-core";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--disable-gpu"] });
const page = await browser.newPage();
await page.goto("https://dividend-cheque.vercel.app/dashboard?w=4eCzkfXvwr5FitCbKtsnnaZx3X1HyXeeQoLj3TXG6WLA&days=30", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForFunction(() => document.body.innerText.includes("Your reward cheque"), { timeout: 120000, polling: 500 });
for (let i = 0; i < 6; i++) {
  await new Promise((r) => setTimeout(r, 3000));
  const info = await page.evaluate(() => {
    const el = document.querySelector(".headline-amount");
    return {
      headlineText: el ? el.textContent : "NO ELEMENT",
      bodyHasIN: document.body.innerText.includes("IN NVDAX"),
      snippet: document.body.innerText.match(/.\{0,30\}IN NVDAX.{0,10}/)?.[0] ?? document.body.innerText.match(/IN NVDX|IN NVDA|IN NV./)?.[0] ?? "none",
    };
  });
  console.log(`t+${(i + 1) * 3}s`, JSON.stringify(info));
  if (info.bodyHasIN) break;
}
await browser.close();
console.log("done");
