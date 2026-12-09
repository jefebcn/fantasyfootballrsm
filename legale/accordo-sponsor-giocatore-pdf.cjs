const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + __dirname + '/accordo-sponsor-giocatore.html', { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready);
  await p.pdf({ path: process.argv[2] || 'Fantatitano-accordo-sponsor-giocatore.pdf', format: 'A4', printBackground: true,
    displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: '<div style="font-size:7pt;width:100%;text-align:center;color:#888;font-family:Arial">Accordo di collaborazione promozionale Fantatitano · pagina <span class="pageNumber"></span> di <span class="totalPages"></span> · sigle ______ / ______</div>',
    margin: { top: '16mm', bottom: '18mm', left: '18mm', right: '18mm' } });
  await b.close(); })();
