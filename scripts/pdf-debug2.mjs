import puppeteer from "puppeteer-core";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--disable-gpu"] });
const page = await browser.newPage();
page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log("[console]", m.type(), m.text().slice(0, 250)); });
page.on("pageerror", (e) => console.log("[pageerror]", String(e).slice(0, 300)));
page.on("response", (r) => { if (r.url().includes("/api/cheque")) console.log("[api/cheque]", r.status()); });
await page.goto("https://dividend-cheque.vercel.app/dashboard?w=4eCzkfXvwr5FitCbKtsnnaZx3X1HyXeeQoLj3TXG6WLA&days=30", { waitUntil: "domcontentloaded", timeout: 120000 });
for (let i = 0; i < 9; i++) {
  await new Promise((r) => setTimeout(r, 10000));
  const info = await page.evaluate(() => {
    const t = document.body.innerText;
    return {
      len: t.length,
      hasYourCheque: t.includes("Your reward cheque"),
      hasIN: t.includes("IN NVDAX"),
      hasLoading: t.includes("Validating Solana address") || t.includes("Preparing your cheque"),
      hasError: t.includes("Couldn't read that wallet"),
      hasGenerate: t.includes("Generate Reward Statement"),
      tail: t.slice(-350).replace(/\n+/g, " | "),
    };
  });
  console.log(`t+${(i + 1) * 10}s`, JSON.stringify(info));
  if (info.hasYourCheque) break;
}
await browser.close();
console.log("done");
