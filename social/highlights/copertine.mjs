// Copertine degli highlights di @fantatitano (Alex, 30/11): un disegno al centro, niente scritte.
// 1080x1920: il cerchio di Instagram prende il centro (diametro ~1000 px su 1080).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
// Uso: node social/highlights/copertine.mjs <cartella di uscita>
const ICO = dirname(fileURLToPath(import.meta.url));
const REPO = `${ICO}/../..`;
const S = process.argv[2];
const OUT = `${S || '.'}/copertine`;
mkdirSync(OUT, { recursive: true });
const f = (p) => pathToFileURL(p).href;

const lista = [
  ['1-inizia', f(`${REPO}/media/tito-sorgenti/saluta.webp`), 'tito'],
  ['2-regole', f(`${ICO}/ico_menu_guide.png`)],
  ['3-leghe', f(`${ICO}/ico_menu_squadre.png`)],
  ['4-giornata', f(`${ICO}/ico_lega_calendario.png`)],
  ['5-gol', f(`${ICO}/ico_menu_assist.png`)],
  ['6-coppa', f(`${ICO}/ico_lega_trofei.png`)],
  ['7-futsal', f(`${REPO}/media/icone/futsal/pallone.svg`), 'futsal'],
  ['8-novita', f(`${ICO}/ico_lega_premi.png`)],
  ['9-giocatore-giornata', f(`${ICO}/ico_lega_rose.png`)],
  ['9b-giocatore-giornata-podio', f(`${ICO}/ico_lega_classifica.png`)],
];

const html = (img, tipo) => {
  const futsal = tipo === 'futsal';
  return `<!doctype html><html><head><meta charset="utf-8"><style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1920px;overflow:hidden}
body{position:relative;background:${futsal ? '#F2F0E9' : '#0A0A0C'}}
${futsal
    ? `body:before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(-62deg,transparent 0 120px,rgba(17,17,17,.05) 120px 126px)}`
    : `body:before{content:'';position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,rgba(75,6,252,.55) 0,rgba(75,6,252,.18) 38%,rgba(10,10,12,0) 62%)}`}
.disco{position:absolute;left:90px;top:510px;width:900px;height:900px;border-radius:50%;
  ${futsal
    ? 'background:repeating-linear-gradient(-62deg,#F2F0E9 0 90px,#e6e3d9 90px 96px);border:16px solid #111;box-shadow:22px 22px 0 #FF4B2B;'
    : 'background:radial-gradient(circle at 50% 38%,#3a12b8 0,#1d0a63 55%,#120640 100%);box-shadow:0 0 0 12px #D9F51F,0 0 90px rgba(75,6,252,.8);'}
  display:flex;align-items:center;justify-content:center;overflow:hidden}
.disco img{width:${tipo === 'tito' ? 'auto' : '560px'};height:${tipo === 'tito' ? '1150px' : '560px'};object-fit:contain;
  ${tipo === 'tito' ? 'margin-top:420px;margin-left:40px;' : ''}${futsal ? 'width:520px;height:520px;transform:rotate(-12deg);' : 'filter:drop-shadow(0 18px 30px rgba(0,0,0,.45));'}}
${futsal ? '.disco:after{content:"";position:absolute;width:150px;height:150px;border-radius:50%;background:#FF4B2B;right:120px;bottom:120px;display:none}' : ''}
</style></head><body><div class="disco"><img src="${img}" alt=""></div>
<script>Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))).then(()=>document.body.dataset.pronto=1)</script></body></html>`;
};

// Se il playwright del repo non trova il suo browser, usa quello della macchina
const b = await chromium.launch().catch(() => chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }));
const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
for (const [nome, img, tipo] of lista) {
  const file = `${OUT}/${nome}.html`;
  writeFileSync(file, html(img, tipo));
  await p.goto(f(file), { waitUntil: 'load' });
  await p.waitForSelector('body[data-pronto]');
  await p.screenshot({ path: `${OUT}/${nome}.jpg`, type: 'jpeg', quality: 92 });
}
await b.close();
console.log('ok');
