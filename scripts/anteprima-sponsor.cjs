/**
 * L'immagine di anteprima di fantatitano.site/sponsor (WhatsApp e simili):
 * media/pagina-sponsor/anteprima.jpg, 1200x630, sotto i 300 kB.
 *
 *   BASE=http://app.local node -r ./prove/strumenti/servi-da-disco.cjs scripts/anteprima-sponsor.cjs
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const p = await (await b.newContext({ viewport: { width: 1200, height: 630 } })).newPage();
  await p.goto(`${BASE}/sponsor.html`);
  await p.evaluate(() => {
    document.body.innerHTML = `<style>
      body{width:1200px;height:630px;overflow:hidden;background:#4B06FC;color:#fff;position:relative}
      .marchio{position:absolute;left:64px;top:52px;font-size:44px;gap:12px}.marchio img{height:44px}
      h1{position:absolute;left:64px;top:150px;width:640px;font-size:80px;line-height:1.08}
      p{position:absolute;left:64px;bottom:58px;background:#D9F51F;color:#0A0A0C;font-weight:700;font-size:30px;line-height:1;padding:18px 26px;border-radius:12px}
      .tel{position:absolute;right:56px;top:44px;width:330px}
      .tito{position:absolute;right:330px;bottom:-20px;width:250px}</style>
      <span class="marchio anton"><img src="/media/pagina-sponsor/corona.webp"><span>FANTA<b>TITANO</b></span></span>
      <h1>Il tuo campionato merita il suo <em>fantacalcio</em></h1><p>Lo costruiamo e lo gestiamo noi</p>
      <div class="tel"><img src="/media/pagina-sponsor/tel-campo.webp"></div><img class="tito" src="/media/pagina-sponsor/tito-saluta.webp">`;
    return Promise.all([...document.images].map((i) => i.decode())).then(() => document.fonts.ready);
  });
  const fuori = path.join(__dirname, '..', 'media/pagina-sponsor/anteprima.jpg');
  await p.screenshot({ path: fuori, type: 'jpeg', quality: 86 });
  console.log(fuori, Math.round(fs.statSync(fuori).size / 1024), 'kB');
  await b.close();
})();
