/**
 * Notizie di calcio e futsal da Titan Pulse (titanpulse.site, sezione sport).
 *
 * Perché passa di qui e non direttamente dal browser: il feed si legge una
 * volta sul server, si tengono solo calcio e futsal, si aggiungono foto e
 * credito e il risultato resta in cache sul bordo di Vercel: il loro sito
 * viene interrogato al massimo ogni 15 minuti, qualunque sia il nostro traffico.
 *
 * Non è un proxy generico: l'indirizzo è fisso qui dentro e non arriva mai
 * dalla richiesta, così nessuno può usarlo per raggiungere altri siti.
 */
const SITO = 'https://titanpulse.site';
const FEED = `${SITO}/feed.xml`;
const FONTE = 'Titan Pulse';
const SPORT = new Set(['calcio', 'futsal']);   // le altre categorie del feed (basket, motori, altro…) restano fuori
const MAX = 12;
const CON_FOTO = 6;   // quante notizie meritano il giro in più per la foto
const UA = 'Fantatitano (+https://fantatitano.site)';

/**
 * og:image è l'originale (1200 px). Il loro sito ridimensiona da solo con
 * /_next/image: 1080 px per la notizia grande, 256 per le miniature in riga.
 */
const ridimensiona = (percorso, w) => `${SITO}/_next/image?url=${encodeURIComponent(percorso)}&w=${w}&q=75`;

/**
 * Il credito che Titan Pulse scrive sotto la foto dell'articolo: «© FSGC / Nome»,
 * «© FSRS», «© FAMS», «© FSC» o «Foto: Nome / Wikimedia Commons, licenza».
 * Senza credito la foto non si mostra.
 */
const CREDITO = />\s*(©\s*(?:FSGC|FSRS|FAMS|FSC)(?:\s*\/\s*[^<]{1,60})?|Foto:\s*[^<]{1,80}Wikimedia Commons[^<]{0,40})\s*</;

const dentro = (xml, tag) => {
  const m = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i'));
  return m ? m[1] : '';
};
/** CDATA via, entità sciolte, tag HTML rimossi: nei titoli RSS capitano tutti e tre. */
const pulisci = (s) => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/<[^>]+>/g, '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ')
  .trim();

/** Le voci del feed che interessano a Fantatitano, già pulite. */
export function leggiFeed(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)]
    .map((m) => m[1])
    .map((it) => {
      const t = Date.parse(pulisci(dentro(it, 'pubDate')));
      return {
        titolo: pulisci(dentro(it, 'title')),
        link: pulisci(dentro(it, 'link')),
        sommario: pulisci(dentro(it, 'description')).slice(0, 240),
        sezione: pulisci(dentro(it, 'category')).toLowerCase(),
        data: Number.isNaN(t) ? null : new Date(t).toISOString(),
      };
    })
    .filter((n) => n.titolo && SPORT.has(n.sezione) && n.link.startsWith(`${SITO}/notizie/`))
    .slice(0, MAX);
}

/** Foto e credito dalla pagina dell'articolo; null se manca uno dei due. */
export function leggiFoto(html) {
  const m = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
  const src = m && m[1].split('?')[0];
  if (!src || !src.startsWith(`${SITO}/foto/`)) return null;   // l'immagine di condivisione generica non è una foto della notizia
  const c = html.match(CREDITO);
  if (!c) return null;
  const percorso = src.slice(SITO.length);
  return { foto: ridimensiona(percorso, 1080), fotoMini: ridimensiona(percorso, 256), credito: pulisci(c[1]) };
}

export default async function handler(req, res) {
  try {
    const r = await fetch(FEED, {
      headers: { 'user-agent': UA, accept: 'application/rss+xml, text/xml' },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw new Error(`feed ${r.status}`);
    const notizie = leggiFeed(await r.text());
    if (!notizie.length) throw new Error('nessuna notizia di calcio o futsal nel feed');

    // Il feed non porta immagini: le prendiamo dalla pagina delle prime CON_FOTO,
    // in parallelo e con poca pazienza. Se una non arriva, quella notizia resta
    // senza foto e il resto non ne risente.
    await Promise.all(notizie.slice(0, CON_FOTO).map(async (n) => {
      try {
        const a = await fetch(n.link, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(7000) });
        if (!a.ok) return;
        const f = leggiFoto(await a.text());
        if (f) Object.assign(n, f);
      } catch { /* niente foto per questa: non è un motivo per far fallire tutto */ }
    }));

    // 15 minuti sul bordo, e fino a un'ora si può servire il vecchio mentre si rinfresca.
    res.setHeader('cache-control', 's-maxage=900, stale-while-revalidate=3600');
    res.setHeader('content-type', 'application/json; charset=utf-8');
    return res.status(200).json({ fonte: FONTE, fonteUrl: `${SITO}/notizie`, notizie });
  } catch (e) {
    // Meglio una sezione che non compare che una dashboard rotta.
    res.setHeader('cache-control', 's-maxage=60');
    return res.status(502).json({ errore: String(e?.message || e), notizie: [] });
  }
}
