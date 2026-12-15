/**
 * L'app Android del Play Store aperta con la barra del browser (15/12).
 *
 * L'app Android e' una TWA: si apre a tutto schermo solo se Chrome riconosce
 * la firma dell'app in /.well-known/assetlinks.json. Il 15/12 abbiamo
 * scoperto che Play aveva aggiornato la chiave di firma e l'impronta nuova
 * mancava: chi aveva l'app la vedeva con la barra dell'indirizzo in cima.
 * Ora l'impronta c'e', ma il telefono si ricorda il controllo andato male
 * finche' non riapre l'app (a volte serve cancellare i dati dell'app).
 *
 * Il sito se ne accorge cosi': arriva dall'app Android (referrer
 * android-app://, vedi origine.js) ma non e' «a tutto schermo»
 * (display-mode: standalone). Solo a loro un foglio con i passi, al massimo
 * una volta al giorno, finche' la barra resta.
 */
const CHIAVE = 'ft.barraAndroid';

/** Mostrarlo? Tutto passato da fuori, cosi' si prova senza browser. */
export function daMostrare({ dentroAppAndroid = false, aTuttoSchermo = false, ultima = '', oggi = '' } = {}) {
  if (!dentroAppAndroid || aTuttoSchermo) return false;
  return ultima !== oggi;
}

export function foglio(t) {
  return `<div class="barra-android">
    <h3>${t('Fantatitano a schermo intero')}</h3>
    <p class="sheet-sub">${t('L\'app si è aperta con la barra del browser in cima. L\'abbiamo sistemata: chiudi Fantatitano anche dalle app recenti e riaprila.')}</p>
    <p class="sheet-sub">${t('Se la barra resta: Impostazioni → App → Fantatitano → Memoria → Cancella spazio di archiviazione, poi riapri l\'app. Squadra e accesso restano.')}</p>
    <button type="button" class="a-btn" data-sheet-chiudi>${t('Ho capito')}</button>
  </div>`;
}

let fatto = false;

export function forse({ sheet, t, dentroAppAndroid, w = typeof window !== 'undefined' ? window : null, oggi = new Date().toISOString().slice(0, 10) }) {
  if (fatto || !w) return false;
  let aTuttoSchermo = false, ultima = '';
  try { aTuttoSchermo = w.matchMedia('(display-mode: standalone)').matches || w.matchMedia('(display-mode: fullscreen)').matches; } catch { /* nel dubbio non lo mostra */ aTuttoSchermo = true; }
  try { ultima = w.localStorage.getItem(CHIAVE) || ''; } catch { /* una volta per apertura */ }
  if (!daMostrare({ dentroAppAndroid, aTuttoSchermo, ultima, oggi })) return false;
  fatto = true;
  try { w.localStorage.setItem(CHIAVE, oggi); } catch { /* resta «fatto» per questa apertura */ }
  sheet(foglio(t));
  return true;
}
