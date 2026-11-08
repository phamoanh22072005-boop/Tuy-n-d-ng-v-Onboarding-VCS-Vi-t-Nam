import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  await page.goto("http://127.0.0.1:3000/login");
  if (page.url().includes("/login")) {
    await page.fill('input[autocomplete="username"]', "admin");
    await page.fill('input[type="password"]', "Vcs@2026Demo!");
    await page.click('button:has-text("Đăng nhập")');
    await page.waitForURL("http://127.0.0.1:3000/");
  }

  const pagesToCapture = ["jobs", "interviews", "offers", "evaluations"];
  for (const p of pagesToCapture) {
    await page.goto(`http://127.0.0.1:3000/${p}`);
    await page.waitForTimeout(800);
    await page.screenshot({ path: `C:/Users/Admin/.gemini/antigravity-cli/brain/0c79a39f-d07b-4fc3-acd4-0d6641331c76/${p}-before.png` });
    console.log(`Captured ${p}`);
  }

  await browser.close();
}

main().catch(console.error);
