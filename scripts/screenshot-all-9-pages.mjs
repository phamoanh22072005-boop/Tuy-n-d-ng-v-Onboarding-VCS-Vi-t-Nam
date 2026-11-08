import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  await page.goto("http://127.0.0.1:3000/login");
  await page.waitForTimeout(1000);
  const userInput = page.locator('input[autocomplete="username"]');
  if (await userInput.isVisible()) {
    await userInput.fill("admin");
    await page.fill('input[type="password"]', "Vcs@2026Demo!");
    await page.click('button:has-text("Đăng nhập")');
    await page.waitForURL("http://127.0.0.1:3000/");
  }

  const pages = [
    "jobs",
    "interviews",
    "evaluations",
    "offers",
    "tests",
    "jobDescriptions",
    "plans",
    "proposals",
    "positions",
  ];

  for (const p of pages) {
    await page.goto(`http://127.0.0.1:3000/${p}`);
    await page.waitForTimeout(600);
    await page.screenshot({
      path: `C:/Users/Admin/.gemini/antigravity-cli/brain/0c79a39f-d07b-4fc3-acd4-0d6641331c76/redesign-${p}.png`,
    });
    console.log(`Captured redesign-${p}.png`);
  }

  // Also test grid view on jobs
  await page.goto("http://127.0.0.1:3000/jobs");
  await page.waitForTimeout(400);
  const gridBtn = page.locator('button:has-text("Dạng thẻ trực quan")');
  if (await gridBtn.isVisible()) {
    await gridBtn.click();
    await page.waitForTimeout(400);
    await page.screenshot({
      path: `C:/Users/Admin/.gemini/antigravity-cli/brain/0c79a39f-d07b-4fc3-acd4-0d6641331c76/redesign-jobs-grid.png`,
    });
    console.log(`Captured redesign-jobs-grid.png`);
  }

  await browser.close();
}

main().catch(console.error);
