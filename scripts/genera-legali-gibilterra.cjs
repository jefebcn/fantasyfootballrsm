/**
 * Le pagine legali di FantaTitano Gibraltar (copia di genera-legali-malta.cjs) anche come HTML statico, in inglese.
 *
 * Come scripts/genera-legali.cjs per San Marino: si costruisce il sito di
 * Gibilterra, lo si apre col browser e si prende il testo delle viste
 * (gibilterra/viste/legali.js) come lo vede chi legge. Le pagine finiscono in
 * gibilterra/pagine/, che il build copia nella radice del sito.
 * Se cambia gibilterra/viste/legali.js si rilancia questo script.
 *
 * Uso:  node scripts/genera-legali-gibilterra.cjs
 */
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('child_process');
const { writeFileSync, mkdtempSync } = require('fs');
const { join } = require('path');
const { tmpdir } = require('os');

const RADICE = join(__dirname, '..');
const PAGINE = [
  ['privacy', 'privacy.html', 'Privacy', 'What data FantaTitano Gibraltar keeps, who sees it and how to delete it.'],
  ['termini', 'termini.html', 'Terms of use', 'How FantaTitano Gibraltar works: what the app promises and what it expects from players.'],
  ['cancella-account', 'cancella-account.html', 'Delete your account', 'How to delete your FantaTitano Gibraltar data, and what happens to it.'],
];
const PORTA = 4198;

const guscio = (titolo, descrizione, corpo, dove) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${titolo} · FantaTitano Gibraltar</title>
<meta name="description" content="${descrizione}">
<meta name="theme-color" content="#DA000C">
<meta name="robots" content="noindex">
<link rel="icon" href="icons/icon-192.png">
<link rel="stylesheet" href="design/tokens/tokens.css">
<link rel="stylesheet" href="styles/font.css">
<link rel="stylesheet" href="styles/app.css">
<style>
  /* La pagina sta in piedi da sola: niente riquadro dell'app, niente barre. */
  body{margin:0;background:var(--bg);color:var(--text);font-family:var(--font-body)}
  .stat{max-width:720px;margin:0 auto;padding:24px 16px calc(40px + env(safe-area-inset-bottom,0px))}
  .stat header{display:flex;align-items:center;gap:12px;margin-bottom:18px}
  .stat header b{font:800 20px var(--font-display);text-transform:uppercase;letter-spacing:.02em}
  .stat header span{font-size:12px;color:var(--text-muted)}
  .stat .a-body{padding:0;gap:14px;display:flex;flex-direction:column}
  .stat .torna{display:inline-block;margin-top:24px;font-size:13px;color:var(--primary)}
</style>
</head>
<body>
<div class="stat">
  <header><img src="icons/icon-192.png" alt="" width="40" height="40" style="border-radius:10px">
    <span><b>FantaTitano Gibraltar</b><br><span>${titolo}</span></span></header>
  ${corpo}
  <a class="torna" href="./#/${dove}">Open this page in the app</a>
</div>
</body>
</html>
`;

(async () => {
  const sito = mkdtempSync(join(tmpdir(), 'gibilterra-legali-'));
  execFileSync(process.execPath, [join(RADICE, 'scripts', 'costruisci-gibilterra.mjs'), sito], { stdio: 'ignore' });
  const server = spawn('python3', ['-m', 'http.server', String(PORTA)], { cwd: sito, stdio: 'ignore' });
  const chiudi = () => { try { server.kill(); } catch { /* gia' morto */ } };
  process.on('exit', chiudi);
  try {
    for (let i = 0; i < 40; i++) {
      try { const r = await fetch(`http://localhost:${PORTA}/index.html`); if (r.ok) break; } catch { /* non ancora su */ }
      await new Promise((k) => setTimeout(k, 250));
    }
    const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
    const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => {
      localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'light', lingua: 'en' }));
    });
    const p = await ctx.newPage();
    for (const [rotta, file, titolo, descrizione] of PAGINE) {
      await p.goto(`http://localhost:${PORTA}/#/${rotta}`, { waitUntil: 'load' });
      await p.waitForSelector('.a-body .group', { timeout: 15000 });
      await p.waitForTimeout(500);
      const corpo = await p.evaluate(() => {
        const m = document.querySelector('.a-body').cloneNode(true);
        m.querySelectorAll('a[href^="#/"]').forEach((a) => a.replaceWith(document.createTextNode(a.textContent)));
        m.querySelectorAll('button, .a-btn, svg').forEach((e) => e.remove());
        return m.outerHTML;
      });
      writeFileSync(join(RADICE, 'gibilterra', 'pagine', file), guscio(titolo, descrizione, corpo, rotta));
      console.log(`gibilterra/pagine/${file}: ${corpo.length} caratteri`);
    }
    await b.close();
  } finally { chiudi(); }
})();
