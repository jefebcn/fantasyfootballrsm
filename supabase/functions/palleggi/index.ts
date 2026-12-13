/**
 * PALLEGGI CON TITO: il controllo delle partite (sfida di Natale 4, 087).
 *
 * L'app, a pallone caduto, manda qui l'id della partita e i tocchi. Qui la
 * partita si rifà da capo con lo stesso motore dell'app (motore.js, copia
 * identica di src/palleggi.js) e il seme che il database ha dato al via: i
 * palleggi li conta il server, non il telefono. Poi natale_palleggi_chiudi
 * salva il risultato e controlla l'orologio del database.
 *
 * POST { id, tocchi: [[ms, x*10, y*10], ..., [carta], ...] }  con il gettone di
 * chi gioca: [carta] è l'indice della carta abilità scelta entrando in un
 * mondo nuovo (dal 03/12), che il motore controlla come i tocchi.
 * Risponde { stato: 'valida' | 'scartata', palleggi, motivo }: «palleggi» sono
 * i PUNTI (palleggi + regali × 5, dal 02/12 sera); la colonna ha tenuto il nome.
 *
 * Si pubblica con verify_jwt attivo (serve aver fatto l'accesso).
 */
import { createClient } from 'npm:@supabase/supabase-js@2.58.0';
import { rifai, MAX_TOCCHI } from './motore.js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const risposta = (corpo: unknown, status = 200) => Response.json(corpo, { status, headers: CORS });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return risposta({ errore: 'solo POST' }, 405);
  try {
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: u, error: eu } = await sb.auth.getUser(jwt);
    if (eu || !u?.user) return risposta({ errore: 'Serve aver fatto l\'accesso.' }, 401);

    const corpo = await req.json().catch(() => ({})) as { id?: number; tocchi?: unknown };
    const id = Number(corpo.id);
    if (!Number.isSafeInteger(id) || id <= 0) return risposta({ errore: 'Partita non valida' }, 400);
    const tocchi = Array.isArray(corpo.tocchi) ? corpo.tocchi.slice(0, MAX_TOCCHI + 1) : null;

    const { data: righe, error: e1 } = await sb.rpc('natale_palleggi_da_controllare', { p_id: id, p_user: u.user.id });
    if (e1) throw e1;
    const p = (righe || [])[0];
    if (!p) return risposta({ errore: 'Partita sconosciuta' }, 404);
    if (p.stato !== 'in corso') return risposta({ errore: 'Partita già chiusa: ne hai cominciata un\'altra?' }, 409);

    const r = tocchi ? rifai(Number(p.seme), tocchi) : { ok: false, palleggi: 0, regali: 0, punti: 0, durata: 0, motivo: 'tocchi mancanti' };
    const { data: fine, error: e2 } = await sb.rpc('natale_palleggi_chiudi', {
      p_id: id, p_user: u.user.id, p_ok: r.ok, p_palleggi: r.punti, p_durata_ms: r.durata,
      p_tocchi: tocchi && tocchi.length <= MAX_TOCCHI ? tocchi : null, p_motivo: r.motivo || null,
    });
    if (e2) throw e2;
    return risposta((fine || [])[0] || { stato: 'scartata', palleggi: null, motivo: 'nessuna risposta' });
  } catch (e) {
    return risposta({ errore: (e as Error)?.message || String(e) }, 500);
  }
});
