/**
 * Base delle grafiche Instagram di @fantatitano.futsal preparate a mano (post
 * 1080x1350, storie 1080x1920): font, corona, credito e riga in fondo.
 * Uso: uno script con i lavori della volta, `NODE_PATH=/opt/node-tools/node_modules`.
 *   const { foto, pagina, marca, nota, stampa } = require('.../base.cjs');
 *   stampa([{ nome: 'post', h: 1350, html: pagina(1350, css, corpo) }], cartella);
 */
const fs = require('node:fs');
const path = require('node:path');

const R = path.join(__dirname, '../../..');
const b64 = (p) => fs.readFileSync(p).toString('base64');
const font = (nome, peso, file) => `@font-face{font-family:${nome};font-weight:${peso};src:url(data:font/woff2;base64,${b64(path.join(R, 'media/font', file))})}`;

/** Una foto del disco come url() per il CSS. */
const foto = (file) => `url(data:image/jpeg;base64,${b64(file)})`;

const marca = `<div class="marca"><img src="data:image/png;base64,${b64(path.join(R, 'videos/lancio-formazione/assets/brand/corona-bianca.png'))}">FANTATITANO <i>FUTSAL</i></div>`;
const nota = '<div class="nota">Contenuto a fini statistici e informativi · dati dai referti ufficiali</div>';

const pagina = (h, css, corpo) => `<!doctype html><meta charset="utf-8"><style>
${font('Teko', '300 700', 'teko-latin.woff2')}${font('Lato', 400, 'lato-400-latin.woff2')}${font('Lato', 700, 'lato-700-latin.woff2')}
*{margin:0;box-sizing:border-box}
body{width:1080px;height:${h}px;background:#111;color:#fff;position:relative;overflow:hidden;font-family:Lato}
.marca{position:absolute;left:52px;top:52px;font:600 46px/1 Teko;display:flex;align-items:center;gap:12px;z-index:5;white-space:pre}
.marca img{height:42px;margin-top:-6px}.marca i{font-style:normal;color:#FF4B2B}
.foto{position:absolute;background-repeat:no-repeat}
.cr{position:absolute;font:700 18px/1 Lato;z-index:4;text-shadow:0 1px 4px #000}
.nota{position:absolute;left:52px;font:400 20px/1 Lato;color:#9a9a9a;z-index:4;bottom:36px}
${css}</style>${corpo}`;

/** Fotografa i lavori in JPG nella cartella `dove`, segnalando i testi che escono dal foglio. */
async function stampa(lavori, dove) {
  const { chromium } = require('playwright');
  // nel cloud il browser c'e' gia', ma non nella versione di node_modules
  const cloud = '/opt/pw-browsers/chromium';
  const b = await chromium.launch(fs.existsSync(cloud) ? { executablePath: cloud } : {});
  const p = await b.newPage();
  for (const l of lavori) {
    await p.setViewportSize({ width: 1080, height: l.h });
    await p.setContent(l.html, { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    const fuori = await p.evaluate(() => [...document.querySelectorAll('body *:not(.foto):not(img)')]
      .filter((e) => e.textContent.trim() && (e.getBoundingClientRect().right > 1080 || e.scrollWidth > e.clientWidth + 2))
      .map((e) => e.textContent.trim().slice(0, 40)));
    await p.screenshot({ path: path.join(dove, `${l.nome}.jpg`), type: 'jpeg', quality: 93 });
    console.log(l.nome, fuori.length ? `ESCE DAL FOGLIO: ${fuori.join(' | ')}` : 'ok');
  }
  await b.close();
}

module.exports = { foto, marca, nota, pagina, stampa };
