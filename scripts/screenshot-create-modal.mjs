import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  // Login
  await page.goto("http://127.0.0.1:3000/login");
  await page.fill('input[autocomplete="username"]', "admin");
  await page.fill('input[type="password"]', "Vcs@2026Demo!");
  await page.click('button:has-text("Đăng nhập")');
  await page.waitForURL("http://127.0.0.1:3000/");

  // Navigate to candidates
  await page.goto("http://127.0.0.1:3000/candidates");
  await page.waitForSelector(".candidate-table-row");

  // Click on "Thêm ứng viên" button
  await page.click('button:has-text("Thêm ứng viên")');
  await page.waitForSelector(".candidate-form-dialog");
  await page.waitForTimeout(500);

  // Take screenshot
  await page.screenshot({ path: "C:/Users/Admin/.gemini/antigravity-cli/brain/0c79a39f-d07b-4fc3-acd4-0d6641331c76/candidate-create-modal.png" });
  console.log("SCREENSHOT_CREATE_MODAL_DONE");
  await browser.close();
}

main().catch(console.error);
