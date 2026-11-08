const { chromium } = require('playwright');
const path = require('node:path');
(async()=>{
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const page=await browser.newPage();
await page.goto('file:///'+path.resolve('docs/HUONG_DAN_CHI_TIET_TUNG_TRANG_VCS_TALENT.html').replace(/\\/g,'/'));
console.log(await page.locator('section').evaluateAll(ss=>ss.map((s,i)=>({page:i+1,height:s.getBoundingClientRect().height,title:s.querySelector('h2').textContent})).filter(s=>s.height>960)));
await page.pdf({path:'docs/HUONG_DAN_CHI_TIET_TUNG_TRANG_VCS_TALENT.pdf',format:'A4',preferCSSPageSize:true,printBackground:true,displayHeaderFooter:true,headerTemplate:'<span></span>',footerTemplate:'<div style="width:100%;padding:0 60px;font-size:9px;color:#617286;display:flex;justify-content:space-between"><span>VCS Talent · Hướng dẫn từng trang · 18/10/2026</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>'});
await browser.close();
})();
