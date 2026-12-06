#!/usr/bin/env bash
# Chi puo' chiamare cosa. Una prova sola, e nasce da un buco vero.
#
# Il 17 settembre, da fuori e con la sola chiave pubblicabile che sta nel
# frontend, il ruolo anonimo riusciva a eseguire le funzioni del database.
# Su una faceva danno: da_avvisare() restituisce endpoint, p256dh e auth di
# ogni iscrizione al push — quanto basta per spedire una notifica al telefono
# di qualcuno — e non controlla chi la chiama, perche' doveva essere
# raggiungibile solo dal service role.
#
# La causa era un permesso dato AL RUOLO anon dai valori predefiniti del
# progetto Supabase, mentre le migrazioni revocavano da PUBLIC. Due cose
# diverse: la revoca non revocava niente. Il Postgres delle prove non aveva
# quei valori predefiniti, quindi qui era tutto verde.
#
# Questa prova tiene il conto: per ogni funzione dell'app, chi la puo'
# eseguire e chi no. Se una migrazione nuova se ne dimentica, diventa rossa
# prima di arrivare sul database vero.
#
#   ./supabase/prove/permessi.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
PORTA=${PORTA:-5467}
export PATH="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -rV | tr "\n" :)$PATH"

rosso() { printf '\033[31m%s\033[0m\n' "$*"; }
verde() { printf '\033[32m%s\033[0m\n' "$*"; }
GUAI=0
ko() { rosso "  KO  $*"; GUAI=$((GUAI+1)); }
ok() { verde "  ok  $*"; }

DATI=$(mktemp -d)
PROPRIETARIO=postgres
id -u postgres >/dev/null 2>&1 || PROPRIETARIO=$(id -un)
chown -R "$PROPRIETARIO" "$DATI" 2>/dev/null || true
COME() { if [ "$(id -un)" = "$PROPRIETARIO" ]; then bash -c "$1"; else su "$PROPRIETARIO" -c "$1"; fi; }
COME "PATH=$PATH initdb -D $DATI -U postgres --auth=trust" >/dev/null
COME "PATH=$PATH pg_ctl -D $DATI -o '-p $PORTA -k /tmp' -l $DATI/log start" >/dev/null
trap 'COME "PATH=$PATH pg_ctl -D $DATI -m immediate stop" >/dev/null 2>&1 || true; rm -rf "$DATI"' EXIT
for _ in $(seq 1 30); do psql -h /tmp -p "$PORTA" -U postgres -c 'select 1' >/dev/null 2>&1 && break; sleep 0.5; done

psql -h /tmp -p "$PORTA" -U postgres -q -c 'create database prova'
Q() { psql -h /tmp -p "$PORTA" -U postgres -d prova -q -v ON_ERROR_STOP=1 "$@"; }
V() { psql -h /tmp -p "$PORTA" -U postgres -d prova -t -A -c "$1" | tr -d '[:space:]'; }

echo "== schema, migrazioni e i permessi predefiniti di Supabase =="
Q -f supabase/prove/ambiente.sql >/dev/null
Q -f supabase/schema.sql >/dev/null
for m in supabase/migrations/*.sql; do Q -f "$m" >/dev/null; done
ok "applicati"

# Le funzioni che vivono dentro le policy RLS e i trigger: valutate col ruolo
# di chi interroga, non tirano fuori niente e restano aperte di proposito.
# Se ne aggiungi una al database, aggiungila qui: e' una scelta, e va scritta.
APERTE="is_judge is_league_admin is_league_member my_member_id matchday_is_frozen
        matchday_lock_at matchday_of current_user_id log_change guard_frozen trade_conta
        solo_autore_cancellato"
# E una che scrive, aperta all'anonimo di proposito: conta_sponsor (018). La
# fascia dello sponsor la vede chiunque apra l'app, anche prima di avere un
# account, e un contatore che conta solo gli iscritti non e' il numero che si
# porta a un rinnovo. Ha tre limiti, ed e' per quelli che sta in questo
# elenco invece che fuori: accetta due soli tipi, scrive solo su uno sponsor
# dentro la sua finestra, e non restituisce niente — non e' una porta per
# leggere. I limiti li provano supabase/prove/funzioni.sql e il controllo
# qui sotto.
APERTE="$APERTE conta_sponsor"
# E segnala_errore (022): gli errori succedono anche prima dell'accesso, e un
# rapporto che arriva solo dagli iscritti perderebbe proprio quelli dello
# schermo d'accesso. Stessi limiti del contatore: scrive una tabella sola,
# taglia i testi, cancella gli indirizzi e-mail, ha un tetto al giorno e non
# restituisce niente.
APERTE="$APERTE segnala_errore"
# E reclutatori_settimana (023): la classifica dei Reclutatori per la storia
# su Instagram, leggibile senza account. Restituisce righe, a differenza delle
# due sopra: per questo il controllo qui sotto guarda che siano SOLO nome
# della squadra e numero, niente identificativi ne' nomi di persona.
APERTE="$APERTE reclutatori_settimana"
# E giocatori_aderenti (044): il bollino «Ha aderito» sulla scheda di un
# giocatore lo vede chiunque. Restituisce solo identificativi del listone
# (virtus_14), mai chi ha scritto la richiesta ne' come l'ha verificata.
APERTE="$APERTE giocatori_aderenti"
# E conta_banner (045): chi vede il banner dei calciatori, e cosa sceglie,
# si conta anche senza account (la pagina #/giocatori si apre dalla storia).
# Come conta_sponsor: pochi tipi, nessun ritorno, un tetto al giorno.
APERTE="$APERTE conta_banner"
# E segnala_assenza (091): il calciatore si segna infortunato da #/fuori anche
# senza account (il link arriva dalle storie). Scrive solo righe sue, e solo
# col codice FT-XXXX di un personaggio VERIFICATO; i codici sbagliati hanno
# un tetto (30 all'ora per gli anonimi) e la tabella l'anonimo non la scrive.
APERTE="$APERTE segnala_assenza"
# E segna_arrivo (095): chi arriva dal link di un sito amico (Titan Pulse) si
# conta anche prima di iscriversi, che e' proprio il numero che serve. Come
# conta_sponsor: fonti in lista chiusa, pagina corta, un tetto al giorno,
# nessun ritorno, e la tabella l'anonimo non la scrive.
APERTE="$APERTE segna_arrivo"
# Su una riga sola, con uno spazio davanti e dietro: il confronto piu' sotto
# cerca " nome " e i ritorni a capo dell'elenco lo facevano fallire per gli
# ultimi di ogni riga. Preso dal guardiano stesso alla prima corsa, che e' il
# modo in cui si scopre che un controllo controlla.
APERTE=" $(echo $APERTE) "

echo "== nessuna funzione dell'app raggiungibile dal ruolo anonimo =="
LISTA=$(psql -h /tmp -p "$PORTA" -U postgres -d prova -t -A -F' ' -c "
  select p.proname, p.oid::regprocedure
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname='public' and p.prokind='f' and p.prosecdef
     and has_function_privilege('anon', p.oid, 'execute')")
SFUGGITE=0
while read -r nome firma; do
  [ -z "$nome" ] && continue
  case "$APERTE" in
    *" $nome "*) ;;
    *) ko "$nome e' eseguibile da anon — manca un revoke nella migrazione ($firma)"; SFUGGITE=1 ;;
  esac
done <<< "$LISTA"
[ "$SFUGGITE" = 0 ] && ok "nessuna, a parte quelle aperte di proposito"

echo "== le funzioni che l'anonimo puo' chiamare non aprono altro =="
# La diretta del campionato (083): la legge chiunque, la scrive solo il turno
# dei gol con la chiave di servizio. Un iscritto che potesse scriverci
# cambierebbe i fantapunti provvisori di tutti.
for ruolo in anon authenticated; do
  [ "$(V "select has_table_privilege('$ruolo','public.partite_live','select')")" = t ] \
    && ok "$ruolo legge partite_live" || ko "$ruolo non legge partite_live: la diretta non si vede"
  for pr in insert update delete truncate; do
    if [ "$(V "select has_table_privilege('$ruolo','public.partite_live','$pr')")" = f ]; then
      ok "$ruolo non ha $pr su partite_live"
    else
      ko "$ruolo ha $pr su partite_live"
    fi
  done
done
# Aperta si', ma limitata: se un giorno restituisse righe invece di void
# diventerebbe un modo per leggere il database senza account, e se l'anonimo
# avesse i permessi sulla tabella il contatore si potrebbe riempire a mano.
if [ "$(V "select pg_get_function_result('public.conta_sponsor(uuid,text)'::regprocedure)")" = void ]; then
  ok "conta_sponsor non restituisce niente"
else
  ko "conta_sponsor ora restituisce qualcosa: da anonimo diventa una finestra sul database"
fi
for pr in select insert update delete; do
  if [ "$(V "select has_table_privilege('anon','public.sponsor_conteggi','$pr')")" = f ]; then
    ok "l'anonimo non ha $pr sui conteggi"
  else
    ko "l'anonimo ha $pr su sponsor_conteggi: il rendiconto si scrive a mano"
  fi
done

if [ "$(V "select pg_get_function_result('public.conta_banner(text)'::regprocedure)")" = void ]; then
  ok "conta_banner non restituisce niente"
else
  ko "conta_banner ora restituisce qualcosa: da anonimo diventa una finestra sul database"
fi
for pr in select insert update delete; do
  if [ "$(V "select has_table_privilege('anon','public.banner_conteggi','$pr')")" = f ]; then
    ok "l'anonimo non ha $pr sui conteggi del banner"
  else
    ko "l'anonimo ha $pr su banner_conteggi: i numeri si scrivono a mano"
  fi
done

for pr in insert update delete; do
  if [ "$(V "select has_table_privilege('anon','public.indisponibili','$pr')")" = f ]; then
    ok "l'anonimo non ha $pr sugli indisponibili (passa solo da segnala_assenza)"
  else
    ko "l'anonimo ha $pr su indisponibili: chiunque segnerebbe fuori chiunque"
  fi
done

if [ "$(V "select pg_get_function_result('public.segnala_errore(text,text,text,text,text)'::regprocedure)")" = void ]; then
  ok "segnala_errore non restituisce niente"
else
  ko "segnala_errore ora restituisce qualcosa: da anonimo diventa una finestra sul database"
fi
for pr in select insert update delete; do
  if [ "$(V "select has_table_privilege('anon','public.errori_app','$pr')")" = f ]; then
    ok "l'anonimo non ha $pr sugli errori"
  else
    ko "l'anonimo ha $pr su errori_app"
  fi
done

if [ "$(V "select pg_get_function_result('public.segna_arrivo(text,text)'::regprocedure)")" = void ]; then
  ok "segna_arrivo non restituisce niente"
else
  ko "segna_arrivo ora restituisce qualcosa: da anonimo diventa una finestra sul database"
fi
for pr in select insert update delete; do
  if [ "$(V "select has_table_privilege('anon','public.arrivi','$pr')")" = f ]; then
    ok "l'anonimo non ha $pr sugli arrivi"
  else
    ko "l'anonimo ha $pr su arrivi: i numeri si scrivono a mano"
  fi
done

if [ "$(V "select pg_get_function_result('public.reclutatori_settimana(integer)'::regprocedure)")" = "TABLE(squadratext,amiciinteger)" ]; then
  ok "reclutatori_settimana dà solo squadra e numero"
else
  ko "reclutatori_settimana ora restituisce altro: da anonimo non deve dare identificativi o nomi"
fi

echo "== la modalita' prudente (032): la legge chiunque, la cambia solo chi amministra =="
# L'import su GitHub la legge con la chiave pubblica: se l'anonimo non la
# vedesse, l'interruttore non fermerebbe niente. Se la potesse scrivere,
# chiunque spegnerebbe gli sponsor o fermerebbe i voti.
# VR: come V, ma con un ruolo (il -q toglie il «SET» davanti al risultato)
VR() { psql -h /tmp -p "$PORTA" -U postgres -d prova -q -t -A -c "set role $1; $2" | tr -d '[:space:]'; }
[ "$(VR anon "select count(*) from public.app_interruttori where chiave = 'prudente'")" = 1 ] \
  && ok "l'anonimo legge l'interruttore" \
  || ko "l'anonimo non legge l'interruttore: l'import non si fermerebbe"
[ "$(VR anon "with x as (update public.app_interruttori set acceso = true returning 1) select count(*) from x")" = 0 ] \
  && ok "l'anonimo non lo accende" \
  || ko "l'anonimo accende la modalita' prudente"
[ "$(VR authenticated "with x as (update public.app_interruttori set acceso = true returning 1) select count(*) from x")" = 0 ] \
  && ok "chi ha fatto l'accesso senza essere admin non lo accende" \
  || ko "chiunque abbia un account accende la modalita' prudente"

echo "== le due del service role sono chiuse anche a chi ha fatto l'accesso =="
for f in "da_avvisare(int)" "promemoria_da_rifare(int,text[])"; do
  for ruolo in anon authenticated; do
    if [ "$(V "select has_function_privilege('$ruolo','public.$f','execute')")" = t ]; then
      ko "$f e' eseguibile da $ruolo"
    else
      ok "$f chiusa a $ruolo"
    fi
  done
  [ "$(V "select has_function_privilege('service_role','public.$f','execute')")" = t ] \
    && ok "$f aperta al service role, che e' chi la usa" \
    || ko "$f non e' eseguibile dal service role: il promemoria non parte piu'"
done

echo "== e l'app funziona ancora: chi ha fatto l'accesso arriva alle sue =="
# Se un revoke e' scritto troppo largo, questa e' la prova che lo prende:
# revocare da PUBLIC senza rimettere il grant spegne l'iscrizione alle leghe.
for f in "create_league(text,text,text,text,text)" "join_league(text,text,text,text)" \
         "entra_come_vice(text)" "elimina_profilo()" "abbandona_lega(uuid)" \
         "chiudi_giornata(int)" "proponi_scambio(uuid,uuid,jsonb,jsonb,int,text)" \
         "offri(uuid,text,int)" "sync_matchday_locks(jsonb)" \
         "compra_giocatore(uuid,text)" "vendi_giocatore(uuid,text)" "mercato_aperto(uuid)"; do
  [ "$(V "select has_function_privilege('authenticated','public.$f','execute')")" = t ] \
    && ok "$f" \
    || ko "$f non e' piu' eseguibile da chi ha fatto l'accesso"
done

echo
if [ "$GUAI" = 0 ]; then verde "tutto a posto"; else rosso "$GUAI problemi"; exit 1; fi
