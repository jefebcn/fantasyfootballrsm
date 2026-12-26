/**
 * Anteprima di un personaggio da girare al giocatore, 1080x1350 (Alex, 26/12):
 * fondo bianco, disegno grande, marchio in basso e sotto «NOME · SQUADRA · NUMERO».
 *
 *   NODE_PATH=/opt/node-tools/node_modules node scripts/personaggi/anteprima.cjs \
 *     taglio.png "BRIAN FLAMMINI · CAILUNGO FUTSAL · 11" anteprima.png
 *
 * taglio.png viene da scontorna.py. I file stanno FUORI dal repository.
 */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [disegno, riga, uscita] = process.argv.slice(2);
const R = path.join(__dirname, '../..');
const b64 = (p) => fs.readFileSync(p).toString('base64');
const font = (nome, p) => `@font-face{font-family:${nome};src:url(data:font/woff2;base64,${b64(p)})}`;
const corona = `url(data:image/png;base64,${b64(path.join(R, 'videos/lancio-formazione/assets/brand/corona-bianca.png'))})`;

const html = `<!doctype html><meta charset="utf-8"><style>
${font('Anton', path.join(R, 'media/font/anton-400-latin.woff2'))}${font('Bebas', path.join(__dirname, 'bebas-neue-latin.woff2'))}
*{margin:0;box-sizing:border-box}
body{width:1080px;height:1350px;background:#fff;position:relative}
.disegno{position:absolute;left:110px;top:50px;width:860px;height:1080px;object-fit:contain}
.marca{position:absolute;top:1172px;left:0;right:0;display:flex;justify-content:center;align-items:center;gap:5px;font:66px/1 Anton;color:#111}
.marca b{width:72px;height:58px;margin-top:2px;background:#4B06FC;-webkit-mask:${corona} center/contain no-repeat}
.marca i{font-style:normal;color:#4B06FC}
.riga{position:absolute;top:1262px;width:100%;text-align:center;font:46px/1 Bebas;letter-spacing:2px;color:#6b6b6b}
</style><img class="disegno" src="data:image/png;base64,${b64(disegno)}">
<div class="marca"><b></b><span>FANTA<i>TITANO</i></span></div><div class="riga">${riga}</div>`;

(async () => {
  // nel cloud il browser e' gia' installato, ma non nella versione di node_modules
  const cloud = '/opt/pw-browsers/chromium';
  const b = await chromium.launch(fs.existsSync(cloud) ? { executablePath: cloud } : {});
  const p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
  await p.setContent(html);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: uscita });
  await b.close();
})();
