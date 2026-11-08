import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  // Login
  await page.goto("http://127.0.0.1:3000/login");
  await page.waitForSelector('input[autocomplete="username"]');
  await page.fill('input[autocomplete="username"]', "admin");
  await page.fill('input[type="password"]', "Vcs@2026Demo!");
  await page.click('button:has-text("Đăng nhập")');
  await page.waitForURL("http://127.0.0.1:3000/");

  // Navigate to candidates
  await page.goto("http://127.0.0.1:3000/candidates");
  await page.waitForSelector(".candidate-table-row");

  // 1. Click on status filter select (16 options with search and dots)
  await page.locator(".custom-select-trigger").first().click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "C:/Users/Admin/.gemini/antigravity-cli/brain/0c79a39f-d07b-4fc3-acd4-0d6641331c76/select-status-filter-options.png" });

  // Close filter dropdown
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);

  // 2. Open "Thêm ứng viên" modal and click on "Vị trí ứng tuyển" select
  await page.click('button:has-text("Thêm ứng viên")');
  await page.waitForSelector(".candidate-form-dialog");
  await page.waitForTimeout(500);

  // Click on "Vị trí ứng tuyển" custom select trigger (second custom-select-trigger in dialog)
  await page.locator('.candidate-form-dialog .custom-select-trigger').nth(1).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "C:/Users/Admin/.gemini/antigravity-cli/brain/0c79a39f-d07b-4fc3-acd4-0d6641331c76/select-form-options.png" });

  console.log("SCREENSHOTS_OPTIONS_DONE");
  await browser.close();
}

main().catch(console.error);
