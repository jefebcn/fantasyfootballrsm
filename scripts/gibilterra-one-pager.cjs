// FantaTitano Gibraltar: dalla pagina docs/gibilterra/one-pager.html il PDF A4 da allegare alle mail.
//   node scripts/gibilterra-one-pager.cjs  [uscita.pdf]
const { chromium } = require('playwright');
const path = require('path');
const DOC = path.join(__dirname, '..', 'docs', 'gibilterra');
const USCITA = process.argv[2] || path.join(DOC, 'FantaTitano-Gibraltar-one-pager.pdf');
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const p = await b.newPage({ viewport: { width: 794, height: 1123 } });
  await p.goto('file://' + path.join(DOC, 'one-pager.html'), { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.pdf({ path: USCITA, format: 'A4', printBackground: true, pageRanges: '1' });
  if (process.argv.includes('--png')) await p.screenshot({ path: USCITA.replace(/\.pdf$/, '.png') });
  await b.close();
  console.log(USCITA);
})();
