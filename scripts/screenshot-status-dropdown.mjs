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

  // Go to jobs
  await page.goto("http://127.0.0.1:3000/jobs");
  await page.waitForTimeout(500);

  // Click on Status select
  const statusTrigger = page.locator('button[aria-label="Lọc trạng thái"]');
  await statusTrigger.click();
  await page.waitForTimeout(400);

  await page.screenshot({
    path: "C:/Users/Admin/.gemini/antigravity-cli/brain/0c79a39f-d07b-4fc3-acd4-0d6641331c76/jobs-status-dropdown-open.png",
  });
  console.log("Captured jobs-status-dropdown-open.png");

  // Go to interviews
  await page.goto("http://127.0.0.1:3000/interviews");
  await page.waitForTimeout(500);

  const interviewStatusTrigger = page.locator('button[aria-label="Lọc trạng thái"]');
  await interviewStatusTrigger.click();
  await page.waitForTimeout(400);

  await page.screenshot({
    path: "C:/Users/Admin/.gemini/antigravity-cli/brain/0c79a39f-d07b-4fc3-acd4-0d6641331c76/interviews-status-dropdown-open.png",
  });
  console.log("Captured interviews-status-dropdown-open.png");

  await browser.close();
}

main().catch(console.error);
