import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createRequire } from 'node:module';
import { mkdir, stat } from 'node:fs/promises';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'docs', 'BAN_GIAO_VCS_TALENT.pdf');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage();
  await page.goto(new URL('../docs/BAN_GIAO_VCS_TALENT.html', import.meta.url).href);
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => document.fonts.ready);
  // A4 minus the @page margins: 178 x 263 mm. Reject accidental overflow.
  const layout = await page.evaluate(() => {
    document.body.style.width = '178mm';
    return [...document.querySelectorAll('.page')].map((section, i) => ({
      page: i + 1,
      height: Math.ceil(section.getBoundingClientRect().height),
      title: section.querySelector('h1,h2')?.textContent,
    }));
  });
  const overflow = layout.filter(section => section.height > 990);
  if (overflow.length) throw new Error(`Pages exceed printable area: ${JSON.stringify(overflow)}`);
  await page.pdf({
    path: output,
    preferCSSPageSize: true,
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate: '<div style="width:100%;padding:0 16mm;font:8px Arial;color:#687b8b;display:flex;justify-content:space-between"><span>VCS TALENT · Tài liệu bàn giao · 31/10/2026</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
  });
  // Validate the PDF actually contains the expected pages and Vietnamese text.
  const apiRequire = createRequire(path.join(root, 'api', 'package.json'));
  const { PDFParse } = apiRequire('pdf-parse');
  const parser = new PDFParse({ url: output });
  try {
    const result = await parser.getText();
    if (result.total !== layout.length) throw new Error(`Expected ${layout.length} pages, got ${result.total}`);
    for (const text of ['Cách dùng tài liệu', 'Database và tệp đính kèm', 'Checklist bàn giao']) {
      if (!result.text.includes(text)) throw new Error(`Missing PDF text: ${text}`);
    }
    console.log(`Verified ${result.total} pages, Vietnamese text extraction OK.`);
  } finally {
    await parser.destroy();
  }
  // Render selected source pages as review images using print CSS.
  const previewDir = path.join(root, 'test-results', 'handover-review');
  await mkdir(previewDir, { recursive: true });
  for (const number of [1, 8, 12, 17]) {
    await page.locator('.page').nth(number - 1).screenshot({ path: path.join(previewDir, `page-${number}.png`) });
  }
  console.log(`PDF: ${output} (${(await stat(output)).size} bytes)`);
  console.log(`Page heights: ${layout.map(p => `${p.page}:${p.height}`).join(', ')}`);
} finally {
  await browser.close();
}
