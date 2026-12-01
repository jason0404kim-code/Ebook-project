// 링크 미리보기 이미지 만들기: node scripts/build-og.cjs
// scripts/og.html을 1200×630으로 찍어 site/og.png에 저장합니다. (Playwright 필요)
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(__dirname, 'og.html'), { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(__dirname, '..', 'site', 'og.png') });
  await browser.close();
  console.log('site/og.png 저장');
})();
