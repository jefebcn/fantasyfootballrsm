/**
 * FantaTitano Gibraltar, anteprima: privacy, termini, cancellazione, memoria locale
 * e licenze, in inglese. Nel build di Gibilterra (scripts/costruisci-gibilterra.mjs) questo
 * file prende il posto di src/views/legali.js: stessi nomi esportati, stessi
 * import relativi. San Marino non lo vede.
 *
 * Descrive l'anteprima com'e' davvero: niente account su un server, tutto in
 * localStorage (fcs:mock, il backend finto di tests/mock-supabase.js), sito
 * servito da un hosting in cloud (senza nome del fornitore: regola di Alex).
 * Prima del lancio vero a Gibraltar queste pagine vanno riscritte.
 */
import { esc, icon } from '../ui.js';
import { TITOLARE, CONTATTO, LEGALI_AGGIORNATE, ETA_MINIMA } from '../config.js';

const blocco = (titolo, righe) => `<section class="group"><h3>${titolo}</h3>
  <div class="a-card testo">${righe.filter(Boolean).map((r) => (Array.isArray(r) ? `<p><b>${r[0]}</b> ${r[1]}</p>` : `<p>${r}</p>`)).join('')}</div></section>`;

const dataEn = (iso) => { const d = new Date(iso); return Number.isFinite(+d)
  ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : iso; };

/** Il titolare e' compilato solo se c'e' almeno un nome e un recapito. */
const titolareCompilato = () => !!(TITOLARE.nome && (TITOLARE.email || CONTATTO));
const rigaTitolare = () => {
  const chi = TITOLARE.nome + (TITOLARE.rappresentante ? `, represented by ${TITOLARE.rappresentante}` : '');
  const r = [chi, TITOLARE.sede, TITOLARE.paese,
    TITOLARE.registrazioneFiscale, TITOLARE.licenza,
    TITOLARE.email || CONTATTO, TITOLARE.telefono, TITOLARE.pec].filter(Boolean).map(esc);
  return r.join(' · ');
};
const contatto = () => esc(CONTATTO);

const avvisoTitolare = `<div class="warn block">${icon('warn', 'ic sm')}<span><b>The data controller is missing.</b>
  Until the details of whoever runs the app are filled in (<code>TITOLARE</code> in <code>src/config.js</code>)
  this notice is not complete.</span></div>`;

const avvisoTrasferimenti = `<div class="warn block">${icon('warn', 'ic sm')}<span><b>The basis for transfers outside the EEA is missing.</b>
  Whoever is responsible for the data is based outside the European Economic Area: the mechanism
  (<code>TITOLARE.trasferimenti</code> in <code>src/config.js</code>) must be stated. Until then this notice is not complete.</span></div>`;

const piede = () => `<p class="small muted" style="text-align:center;margin-top:4px">
  Last updated: ${esc(dataEn(LEGALI_AGGIORNATE))}.<br>FANTATITANO™ · trademark filed</p>`;

const anteprima = blocco('This is a preview', [
  'FantaTitano Gibraltar is a free fantasy football game on the Gibraltar Football League. The site at <b>gibraltar.fantatitano.site</b> is a <b>preview</b>: it works without an account on a server.',
  'Your account, leagues, squads, line-ups and scores are saved <b>only in this browser, on this device</b>. Nothing you type is sent to the FantaTitano database, and we cannot see it.',
  'When the full app launches in Gibraltar it will have real accounts, and these pages will be rewritten to describe it before that happens.',
]);

const disclaimer = blocco('Honesty about this page', [
  `This text describes how the preview works today and is written to be understood, not in the language of a contract. If something is unclear or looks wrong, write to ${contatto()} and we will fix it.`,
]);

export const privacy = {
  title: 'Privacy', appbar: 'back', sub: () => 'What data the preview keeps',
  render() {
    return `<main class="a-body">
      ${titolareCompilato() ? '' : avvisoTitolare}
      ${!TITOLARE.dentroSEE && !TITOLARE.trasferimenti ? avvisoTrasferimenti : ''}
      ${anteprima}
      ${blocco('Who is responsible for your data', [
    titolareCompilato()
      ? `Data controller: ${rigaTitolare()}. For any request about your data, write to that address.`
      : `The data controller has not been named yet. In the meantime, write to ${contatto()}.`,
    'There is no data protection officer (DPO): the app does not carry out large-scale processing or systematic monitoring, so one is not required.',
  ])}
      ${blocco('What is saved, and where', [
    ['Your account:', 'the e-mail address, name and password you choose, so you can log back in. They are saved on this device only. The password is never stored as you typed it, only as a one-way fingerprint (a hash); even so, <b>do not use a password you use anywhere else</b>. No e-mail is ever sent to you: the preview has no confirmation or password-reset messages.'],
    ['Your team:', 'name, badge, kit, squad, line-ups and the score of each round. On this device only.'],
    ['Error reports and usage counts:', 'the full app sends a technical report when something goes wrong and counts how often it is opened. In the preview these go to the stand-in server that runs inside your browser, and stay on this device.'],
    ['What the hosting provider sees:', 'the site is served by a cloud hosting provider. As with any website, it processes technical data about each request — your IP address, the type of browser and the page requested — to deliver the pages to you.'],
    'There is no profiling, no third-party tracking, no analytics and no advertising. No data is sold or passed on.',
  ])}
      ${blocco('On what basis', [
    ['Legitimate interest:', 'the technical request data handled by the hosting provider. Without it the site cannot be delivered.'],
    'What you save in the preview stays on your device and never reaches us, so we do not process it: it is under your control.',
  ])}
      ${blocco('Who sees it', [
    'Nobody else. In the preview each visitor plays alone on their own device: other people cannot see your team, your name or your line-ups, and neither can we.',
  ])}
      ${blocco('How long it stays', [
    'On this device, until you remove it. Logging out does not delete it: it is kept so you can log back in.',
    'To remove everything, open <b>Profile</b> and tap <b>Delete profile</b>, or clear the data of this site in your browser settings, or uninstall the app if you added it to your home screen. Nothing is left anywhere else.',
  ])}
      ${blocco('Football data and players', [
    'Player names, clubs and match events come from the public official match reports of the Gibraltar Football Association (gibraltarfa.com). Player roles and market values come from public Transfermarkt squad pages. They describe the matches: they are not your personal data as a user.',
    `<b>If you play in the Gibraltar Football League</b> and do not want to appear, write to ${contatto()}: you will be shown only as “Player”, with your role and club.`,
  ])}
      ${blocco('Your rights', [
    'You can ask to <b>see</b> the data about you, to <b>correct</b> it, to <b>delete</b> it, to <b>restrict</b> its use, to <b>receive</b> it in a machine-readable format and to <b>object</b> to processing based on legitimate interest.',
    'Almost everything the preview keeps is on your device, so you control it directly: team name, badge and kit are changed in <a href="#/squadra">My team</a>; from <a href="#/impostazioni">Settings</a> you can download your data as a file, built on your device without going through any server, and delete your profile; clearing the data of this site deletes it all.',
    titolareCompilato()
      ? `For anything else, write to ${esc(TITOLARE.email || CONTATTO)}: you will get an answer within one month.`
      : `For anything else, write to ${contatto()}.`,
    'If you think your data is being handled badly, you can complain to the supervisory authority of your country: in Gibraltar, the Gibraltar Regulatory Authority (GRA).',
  ])}
      ${blocco('Children', [
    `The game is not meant for anyone under ${ETA_MINIMA} and does not ask for or use children's data.`,
  ])}
      ${blocco('If this page changes', [
    'Important changes are written here, with the date at the bottom. Before the full app launches in Gibraltar this page will be rewritten to describe it.',
  ])}
      ${blocco('Club badges', [
    'The club badges in the preview are placeholders with the club initials: they are not the official badges. FantaTitano Gibraltar does not use the logos of the clubs, the Gibraltar Football Association or the Gibraltar Football League.',
  ])}
      ${disclaimer}
      ${piede()}
    </main>`;
  },
};

export const termini = {
  title: 'Terms', appbar: 'back', sub: () => 'How the game works',
  render() {
    return `<main class="a-body">
      ${blocco('What it is', [
    'FantaTitano Gibraltar is a fantasy football game on the Gibraltar Football League, played for fun. It is free: no purchases, no subscriptions, no money prizes. There are no prizes and no payments in the preview.',
    'This site is a preview: your game is saved only on this device (see <a href="#/privacy">Privacy</a>).',
    'FantaTitano Gibraltar is not affiliated with, endorsed or sponsored by the Gibraltar Football Association, the Gibraltar Football League or the clubs, and does not represent their views. Permission from the Gibraltar Football Association is being requested.',
  ])}
      ${blocco('Who owns the app', [
    'FANTATITANO™ is a trademark filed in San Marino (application no. SM-M-202600154 of 6 November 2026).',
    'The code, graphics, illustrations and texts of the app belong to whoever runs the app: all rights reserved. They may not be copied, republished or reused, in whole or in part, without written permission.',
    'You may not extract the app\'s data automatically (ratings, prices, statistics, fixtures, squads), with programs, bots or by reading the code, or rebuild the app or its data to reuse them elsewhere.',
    'The names of players and clubs and the match results belong to whoever holds the rights to them: the app uses them only to make the game work.',
    'The club badges in the preview are placeholders with the club initials: they are not the official badges and do not suggest any link with the clubs.',
  ])}
      ${blocco('Who can play', [
    `You must be at least ${ETA_MINIMA} years old. One team per person in each league: shared or duplicate profiles spoil the game.`,
    'In the preview your account exists only in this browser: anyone who uses this device can open it, so play on a device that is yours.',
  ])}
      ${blocco('How ratings are calculated', [
    'Ratings are not given by journalists: they come from the objective events in the official match reports (the “Gibraltar Rating”). The full rules are in the <a href="#/regolamento">Rules</a>, which are the reference in case of disagreement.',
    'In the preview, match events are taken from the official GFA match reports. Player roles and prices are provisional.',
    'A league admin can change some rule options during the season: when that happens, rounds not yet frozen are recalculated. The app warns whoever is about to do it.',
  ])}
      ${blocco('What we expect from you', [
    'Choose team names you would be happy for anyone to see: no insults and nothing aimed at a person.',
    'Photos you upload as a badge must be yours or free to use. By uploading them you confirm you have the right to do so.',
  ])}
      ${blocco('Warranty and liability', [
    'The preview is offered as it is, with no guarantee: it may change or stop, get a calculation wrong or lose data — for example if the browser clears the site data. Do not keep anything in it that you care about and do not have elsewhere.',
    'Whoever runs the app is liable for what the law makes them liable for — and this line is not meant to avoid that — but not for a match that is not played, an error in the source match report, or points lost to a score that is later corrected.',
  ])}
      ${blocco('Leaving', [
    'You can leave a league whenever you like. Everything you saved in the preview goes away when you delete your profile (Profile, then Delete profile), clear the data of this site in your browser, or uninstall the app if you added it to your home screen.',
  ])}
      ${blocco('Law and changes', [
    TITOLARE.paese
      ? `Applicable law: ${esc(TITOLARE.paese)}. If you are a consumer, you keep the protections of the country where you live, which nothing here can take away.`
      : 'The applicable law will be stated together with the details of whoever runs the app. If you are a consumer, you keep the protections of the country where you live.',
    'If these terms change, you will find it written here with the date at the bottom. Continuing to use the app after a change means accepting it; if you do not agree, you can stop playing and clear the site data.',
  ])}
      ${blocco('Honesty about this page', [
    'This text also describes the intentions of the project and is written to be understood: it is not a contract drafted by a lawyer.',
  ])}
      ${piede()}
    </main>`;
  },
};

/**
 * Cancellare i dati, spiegato anche a chi NON ha l'app aperta. Nell'anteprima
 * non c'e' un account sul server: si cancella svuotando i dati del sito.
 * (Il tasto «Cancella il profilo» chiama la rpc elimina_profilo, che il backend
 * finto non ha: per questo qui non lo si indica.)
 */
export const cancella = {
  title: 'Delete your data', appbar: 'back', sub: () => 'Everything is on your device',
  render() {
    return `<main class="a-body">
      ${blocco('Which app this is about', [
    `This page is about <b>FantaTitano Gibraltar</b>, the preview of the fantasy football game on the Gibraltar Football League at <b>gibraltar.fantatitano.site</b>${titolareCompilato() ? `, published by ${esc(TITOLARE.nome)}` : ''}.`,
    'In the preview there is no account on a server: your account, leagues, squads and line-ups exist only in the browser where you created them.',
  ])}
      ${blocco('How to delete everything', [
    'From the app: open <b>Profile</b>, scroll down to <b>Delete profile</b> and confirm. Your account, your squads and the leagues you created are removed from this device at once.',
    'Or clear the data of this site (<b>gibraltar.fantatitano.site</b>) in your browser settings: account, leagues, squads, line-ups and scores are gone at once. If you added the app to your home screen, uninstalling it does the same.',
    'Logging out is not enough: the data stays on the device so you can log back in.',
    'Before deleting you can <b>download your data</b> from Settings, in a file that stays with you.',
  ])}
      ${blocco('Nothing to delete on our side', [
    'Nothing you typed in the preview has reached the FantaTitano database, so there is nothing for us to delete.',
    'The hosting provider handles technical request data (IP address, browser) to deliver the pages; it is not linked to any account, because in the preview there is none.',
    `For any question, write to <b>${contatto()}</b>.`,
  ])}
      ${blocco('If you are a player', [
    `If you play in the Gibraltar Football League and do not want to appear in the game, write to <b>${contatto()}</b>: you will be shown only as “Player”, with your role and club.`,
  ])}
      ${blocco('More about your data', [
    `What the preview keeps and why is explained in the privacy notice, at ${esc('gibraltar.fantatitano.site/privacy.html')}.`,
  ])}
    </main>`;
  },
};

export const archiviazione = {
  title: 'Cookies and local storage', appbar: 'back', sub: () => 'What stays on this device',
  render() {
    const chiavi = [
      ['fcs:mock', 'the stand-in server of the preview: your account (e-mail, name and password), leagues, squads, line-ups, scores and match reports. Removing it removes your game'],
      ['fcs:supabase', 'tells the app to use the stand-in server in your browser instead of a real one'],
      ['fcs:auth', 'which sign-in system the app uses'],
      ['fcs:prefs', 'theme, language, reminders, the league you opened last'],
      ['fcs:email', 'the e-mail remembered on the sign-in screen, if you asked for it'],
      ['fcs:invito, fcs:da', 'if you arrived from an invite link: the league code and who sent it, until you join (two weeks at most)'],
    ];
    return `<main class="a-body">
      ${blocco('No banner, and why', [
    'This site <b>uses no cookies</b>: none for profiling and none for statistics. There is no traffic analytics and no third-party tool following you.',
    'It uses the local storage of your browser, only for what the game needs to work — in the preview, that includes your whole game. That is why no window asks for your consent: it is not required for storage that is strictly necessary, and asking anyway would only get in your way.',
    'Fonts, images and the intro video are served by this site itself: <b>opening the preview loads nothing from other sites</b>.',
  ])}
      ${blocco('What is inside, entry by entry', [
    ...chiavi.map(([k, d]) => [`<code>${k}</code>`, d]),
    'A few other entries starting with <code>fcs:</code> hold small interface notes, such as favourites or messages already seen.',
  ])}
      ${blocco('Where it does not go', [
    'All of this stays on this device, in this browser. It is not sent to any server, ours or anyone else\'s, and other sites cannot read it.',
    'In sessionStorage, which empties by itself when you close the tab, there are only small technical flags, for example that the preview notice has already been shown.',
  ])}
      ${blocco('How to delete it', [
    'Logging out from <a href="#/impostazioni">Settings</a> ends the session but keeps your game on this device.',
    'To remove your account and squads, use Delete profile in <a href="#/impostazioni">Settings</a>. To remove everything, clear the data of this site in your browser settings, or uninstall the app if you added it to your home screen. Nothing is left anywhere else.',
    'The service worker cache (the pages saved so the app works offline) contains only app files: none of your data.',
  ])}
      ${piede()}
    </main>`;
  },
};

export const licenze = {
  title: 'Licences and credits', appbar: 'back', sub: () => 'Who owns what you see',
  render() {
    return `<main class="a-body">
      ${blocco('Football data', [
    'Player names, clubs and match events come from the public official match reports of the <b>Gibraltar Football Association</b> (Gibraltar FA website). Player roles and market values come from public <b>Transfermarkt</b> squad pages. Here they are only reorganised.',
    'Names of clubs and players appear only to describe who played and how, as newspapers and statistics sites do. FantaTitano Gibraltar is not affiliated with, endorsed or sponsored by the Gibraltar Football Association, the Gibraltar Football League or the clubs, and does not use their logos: the club badges in the preview are placeholders with the club initials. Permission from the GFA is being requested.',
    `If the GFA, a club or a player has comments on how this data appears, write to ${contatto()}. Players who do not want to appear will be shown only as “Player”, with their role and club.`,
  ])}
      ${blocco('Third-party software', [
    ['Lato, IBM Plex Mono and Anton', 'the fonts, under the SIL Open Font License 1.1, which allows them to be redistributed: the files are served by this site.'],
    'The rest of the preview, including the stand-in server that runs in your browser, is written for this project without frameworks or libraries: no other third-party code runs on this page.',
  ])}
      ${blocco('Images and characters', [
    'The Rock of Gibraltar header image, the sign-in image and the intro video were generated with AI image and video models for this preview.',
    'The player caricatures you can choose as an avatar are original, created for this project: each one is different and none shows a real person.',
    '<b>TITO</b>, the purple little dragon, is the FantaTitano mascot, drawn for this project.',
    'Badges and kits uploaded by players stay with whoever uploaded them, and in the preview they stay on that device.',
    'The logo and the pitch were drawn for this project.',
    'The icons (menu, match events, bottom bar) were drawn for FantaTitano in October 2026.',
  ])}
      ${piede()}
    </main>`;
  },
};
