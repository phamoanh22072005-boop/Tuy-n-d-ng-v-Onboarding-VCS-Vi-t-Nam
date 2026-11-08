const { chromium } = require('playwright');
const path = require('node:path');
(async () => {
 const browser = await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const page = await browser.newPage();
 await page.goto('file:///' + path.resolve('docs/HUONG_DAN_SU_DUNG_VCS_TALENT.html').replace(/\\/g,'/'));
 await page.pdf({path:'docs/HUONG_DAN_SU_DUNG_VCS_TALENT.pdf',format:'A4',printBackground:true,displayHeaderFooter:true,headerTemplate:'<span></span>',footerTemplate:'<div style="font-size:9px;color:#617286;width:100%;padding:0 60px;display:flex;justify-content:space-between"><span>VCS Talent · Hướng dẫn sử dụng · 18/10/2026</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',preferCSSPageSize:true});
 console.log('PDF created');
 await browser.close();
})();
