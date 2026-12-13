/**
 * FantaTitano Malta: privacy, termini, cancellazione, memoria locale e licenze,
 * in inglese. Nel build di Malta (scripts/costruisci-malta.mjs) questo file
 * prende il posto di src/views/legali.js: stessi nomi esportati, stessi import
 * relativi. San Marino non lo vede.
 *
 * Descrive l'app vera di Malta (dall'8/12): account sul database di Malta
 * (server nell'Unione), e-mail di accesso e di benvenuto, avviso al titolare a
 * ogni iscrizione (supabase/malta/avviso-e-benvenuto.sql). E' la versione
 * inglese di src/views/legali.js senza quello che a Malta non c'e' (shop,
 * sponsor, video FSGC, personaggi dei calciatori, futsal, Apple).
 * Niente nome dei fornitori in pagina (regola di Alex, 13/10): categoria e luogo.
 * Se cambia, si rilancia node scripts/genera-legali-malta.cjs (malta/pagine/).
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

/**
 * La base del trasferimento, in inglese. In src/config.js (TITOLARE.trasferimenti)
 * c'e' in italiano per San Marino: qui la traduzione per Paese. Se il titolare
 * cambia Paese e qui non c'e', compare l'avviso invece di una frase inventata.
 */
const TRASFERIMENTI = {
  'San Marino': 'San Marino has a data protection law aligned with the GDPR (Law no. 171 of 21 December 2018) and its own supervisory authority. '
    + 'The data stay on the servers in the Union: from San Marino they are accessed only to run the app (support, checks, corrections), with protected access reserved to the data controller, '
    + 'and they are not copied elsewhere or sold. If you live in the Union, all the GDPR rights described below apply to you.',
};
const trasferimento = () => (TITOLARE.trasferimenti ? TRASFERIMENTI[TITOLARE.paese] || '' : '');

const rigaDove = () => 'The data live in a cloud database, on servers in the European Union.'
  + (TITOLARE.dentroSEE
    ? ' No transfers outside the European Economic Area are planned; if one were ever needed, this page would say so first.'
    : (TITOLARE.paese ? ` Whoever is responsible for the data is based outside the European Economic Area (${esc(TITOLARE.paese)}), so they manage them from there.` : '')
      + (trasferimento() ? ` ${esc(trasferimento())}` : '')
      + (TITOLARE.rappresentanteUE ? ` Representative in the European Economic Area: ${esc(TITOLARE.rappresentanteUE)}.` : ''));

const avvisoTitolare = `<div class="warn block">${icon('warn', 'ic sm')}<span><b>The data controller is missing.</b>
  Until the details of whoever runs the app are filled in (<code>TITOLARE</code> in <code>src/config.js</code>)
  this notice is not complete.</span></div>`;

const avvisoTrasferimenti = `<div class="warn block">${icon('warn', 'ic sm')}<span><b>The basis for transfers outside the EEA is missing.</b>
  Whoever is responsible for the data is based outside the European Economic Area: the mechanism
  (<code>TITOLARE.trasferimenti</code> in <code>src/config.js</code>, in English in <code>malta/viste/legali.js</code>) must be stated. Until then this notice is not complete.</span></div>`;

// La data di queste pagine, non solo di quelle di San Marino (src/config.js): l'app vera di Malta e' dell'8/12.
const LEGALI_AGGIORNATE_MALTA = LEGALI_AGGIORNATE > '2026-12-08' ? LEGALI_AGGIORNATE : '2026-12-08';
const piede = () => `<p class="small muted" style="text-align:center;margin-top:4px">
  Last updated: ${esc(dataEn(LEGALI_AGGIORNATE_MALTA))}.<br>FANTATITANO™ · trademark filed</p>`;

const disclaimer = blocco('Honesty about this page', [
  `This text describes how the app works today and is written to be understood, not in the language of a contract. If something is unclear or looks wrong, write to ${contatto()} and we will fix it.`,
]);

export const privacy = {
  title: 'Privacy', appbar: 'back', sub: () => 'What data the app keeps',
  render() {
    return `<main class="a-body">
      ${titolareCompilato() ? '' : avvisoTitolare}
      ${!TITOLARE.dentroSEE && !trasferimento() ? avvisoTrasferimenti : ''}
      ${blocco('Who is responsible for your data', [
    titolareCompilato()
      ? `Data controller: ${rigaTitolare()}. For any request about your data, write to that address.`
      : `The data controller is not stated yet. In the meantime, write to ${contatto()}.`,
    'There is no data protection officer (DPO): the app does not carry out large-scale processing or systematic monitoring, so one is not required.',
  ])}
      ${blocco('What is saved and why', [
    ['Your account:', 'the e-mail address and name you choose, so you can log in and be recognised. Nobody sees your password, not even whoever runs the app: it is kept encrypted by the service that handles sign-in.'],
    ['E-mails we send you:', 'a welcome e-mail when you sign up, and the e-mails you ask for (confirming your address, a sign-in link, a new password). Nothing else: no newsletters and no advertising. If you sign up with an address that hides your real one, no welcome e-mail is sent.'],
    ['A notice to whoever runs the app:', 'when someone signs up, the person who runs the app gets a short e-mail with the new player\'s name and e-mail address, to follow the sign-ups and spot fake accounts. It goes only to them.'],
    ['Your team:', 'name, badge, kit, squad, line-ups and the score of each round. Without these the game does not exist.'],
    ['What you do in a league:', 'the messages you write on the league noticeboard, the disputes you open and, for the Data Judge, the log of changes to the ratings. They are needed to play together and to be able to show how a score came about.'],
    ['App errors:', 'if the app goes wrong on your phone, it sends a technical report: the error message, the app version, the screen (without which player or match you were looking at) and the type of phone, for example “Android · Chrome”. <b>Nothing that says who you are</b>: no account, no device identifier, and an e-mail address that ends up inside a message by chance is removed before saving. It is kept on the same servers as everything else, read only by whoever runs the app to fix bugs, and deleted automatically after 30 days.'],
    ['When you open the app:', 'the <b>day</b> you opened it is recorded, once only even if you open it ten times. No time, no screens, no phone and no IP address. It is used only to count how many people use the app and whether they come back, it is seen only by whoever runs the app, it is deleted automatically after 400 days and goes at once if you delete your account.'],
    ['The sections you open:', 'for each section of the app (for example Line-up or Table) only the <b>daily total</b> is counted: a phone counts once a day per section. Who opened it, when and from which phone is not saved: there is nothing that leads to you. It is used to understand which parts of the app are used, and it is deleted automatically after 400 days.'],
    ['Who invited you:', 'if you sign up from another player\'s link, your profile records who sent it. It is used only to count the friends they brought (the “Recruiter” badge): <b>others see the number, never who the friends are</b>. It applies only to a new account and cannot be changed.'],
    'There is no profiling, no third-party trackers and no marketing cookies. No data is sold or passed on.',
  ])}
      ${blocco('On what basis', [
    ['Contract:', 'account, team, squads, line-ups, scores and the e-mails you ask for. They are what you need to play: without them the app cannot give you the service you signed up for.'],
    ['Legitimate interest:', 'the notice of each new sign-up and the welcome e-mail, the Data Judge\'s change log, the server\'s technical logs and the app\'s error reports, to keep the service running, fix its bugs, stop fake accounts and be able to show how a disputed rating was calculated. Also who invited you, to give the “Recruiter” badge to whoever brings friends; and the day you open the app, with the total of how often each section is opened, to understand whether the service works and improve it.'],
    ['Consent:', 'only for what you choose, such as uploading a photo as your badge. You can withdraw it at any time by removing the photo.'],
  ])}
      ${blocco('Who sees it', [
    'The other members of your league see team name, manager name, badge, kit, squad, the messages on the noticeboard and the line-ups once each round has closed. That is the game.',
    'Your e-mail address is not visible to the other members.',
    ['Recruiters:', 'next to your team the others see the “Recruiter” badge and how many friends you brought.'],
    ['Providers:', 'the provider of the database and sign-in, with servers in the European Union, and the e-mail delivery service that sends the e-mails above process the data on behalf of whoever runs the app, as data processors, and do not use them for themselves.'],
  ])}
      ${blocco('Where it is kept and for how long', [
    rigaDove(),
    ['How long:', 'as long as your team exists in a league. When the league or your profile is deleted, the data go with them. The log of changes to the ratings stays as long as the league does, anonymised for anyone who has left it.'],
  ])}
      ${blocco('Football data and players', [
    'The player list, fixtures and match events are not your personal data as a user: they are statistical data taken from the public official match reports of the Malta Football Association (MFA Match Centre). Player roles and market values come from public Transfermarkt squad pages.',
    `<b>If you play in the Malta Premier League</b> and do not want to appear, write to ${contatto()}: you will be shown only as “Player”, with your role and club.`,
  ])}
      ${blocco('Your rights', [
    'You can ask to <b>see</b> the data about you, to <b>correct</b> it, to <b>delete</b> it, to <b>restrict</b> its use, to <b>receive</b> it in a machine-readable format and to <b>object</b> to processing based on legitimate interest.',
    'You can do many things yourself: team name, badge and kit are changed in <a href="#/squadra">My team</a>, and whoever created a league deletes it, with everything in it, for everyone, from <a href="#/lega">Members</a>.',
    '<b>Taking your data with you</b> and <b>deleting your profile</b> are two buttons in <a href="#/impostazioni">Profile</a>: the first downloads a file with account, team, squad and line-ups, built on your phone without going through any server; the second removes account, teams, squads, line-ups and disputes, and the leagues where you were the only member go with you. If you are the admin of a league where someone else plays, it stops and tells you: first hand the league to someone else or delete it.',
    'Without the app at hand, the way to delete your account is written in full at <b>malta.fantatitano.site/cancella-account.html</b>: you can read it without installing anything and without logging in.',
    titolareCompilato()
      ? `For anything else, write to ${esc(TITOLARE.email || CONTATTO)}: you will get an answer within one month.`
      : `For anything else, write to ${contatto()}.`,
    'If you think your data is being handled badly, you can complain to the supervisory authority of your country: in Malta, the Information and Data Protection Commissioner (IDPC); in San Marino, the Autorità Garante per la protezione dei dati personali.',
  ])}
      ${blocco('Children', [
    `The app is not meant for anyone under ${ETA_MINIMA} and does not ask for or use children's data. If you notice that a profile belongs to a child under that age, tell us at ${contatto()}: it will be removed.`,
  ])}
      ${blocco('If this page changes', [
    'Important changes are written here, with the date at the bottom. If something substantial changed — a new provider, a new kind of processing — you would find it pointed out in the app, not only on this page.',
  ])}
      ${blocco('Club badges', [
    'The club badges in the app are placeholders with the club initials: they are not the official badges. FantaTitano Malta does not use the logos of the clubs, the Malta Football Association or the Malta Premier League.',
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
    'FantaTitano Malta is a fantasy football game on the Malta Premier League, played for fun. It is free: no purchases, no subscriptions, no money prizes.',
    'FantaTitano Malta is not affiliated with, endorsed or sponsored by the Malta Football Association, the Malta Premier League or the clubs, and does not represent their views. We have asked the Malta Football Association and the Malta Premier League for permission.',
  ])}
      ${blocco('Who owns the app', [
    'FANTATITANO™ is a trademark filed in San Marino (application no. SM-M-202600154 of 6 November 2026).',
    'The code, graphics, illustrations and texts of the app belong to whoever runs the app: all rights reserved. They may not be copied, republished or reused, in whole or in part, without written permission.',
    'You may not extract the app\'s data automatically (ratings, prices, statistics, fixtures, squads), with programs, bots or by reading the code, or rebuild the app or its data to reuse them elsewhere. The app\'s data contain marks that make it possible to prove they were copied.',
    'The names of players and clubs and the match results belong to whoever holds the rights to them: the app uses them only to make the game work.',
    'The club badges in the app are placeholders with the club initials: they are not the official badges and do not suggest any link with the clubs.',
  ])}
      ${blocco('Who can play', [
    `You must be at least ${ETA_MINIMA} years old, with one account each. One profile for several people, or several profiles for the same person in the same league, spoil the game for everyone.`,
    'Your login details are yours: if you notice that someone else is getting into your profile, change your password and tell us.',
  ])}
      ${blocco('How ratings are calculated', [
    'Ratings are not given by journalists: they come from the objective events in the official MFA match reports (the “Malta Rating”). Those reports do not record assists or saved penalties, so in Malta they do not count. The full rules are in the <a href="#/regolamento">Rules</a>, which are the reference in case of disagreement.',
    'The Data Judge enters the events and freezes the rounds. Until a round is frozen you can open a dispute; after that, the round is not touched again.',
    'A league admin can change some rule options during the season: when that happens, rounds not yet frozen are recalculated. The app warns whoever is about to do it.',
  ])}
      ${blocco('What we expect from you', [
    'Other people see the teams, names and messages you choose: no insults, nothing aimed at a person, nothing that someone in the league would not want linked to them.',
    'Photos you upload as a badge must be yours or free to use. By uploading them you confirm you have the right to do so, and you let the other members of the league see them, nothing more.',
    'A league admin can remove unsuitable content and, in serious cases, remove from the league whoever posted it.',
  ])}
      ${blocco('Warranty and liability', [
    'The app is offered as it is, with no guarantee that it will always be available: it is an independent project, it may stop, get a calculation wrong or lose data. Do not keep anything in it that you care about and do not have elsewhere.',
    'Whoever runs the app is liable for what the law makes them liable for — and this line is not meant to avoid that — but not for a match that is not played, an error in the source match report, or points lost to a score that is later corrected.',
  ])}
      ${blocco('Leaving', [
    'You can leave a league whenever you like from Members. Whoever created the league can delete it, and it disappears for everyone.',
    'To delete your account there is a button in Profile: account, teams, squads, line-ups and disputes go. The log of changes to the ratings stays, without your name attached — it is the proof of how a score came about and it is needed by the others in the league.',
  ])}
      ${blocco('Law and changes', [
    TITOLARE.paese
      ? `Applicable law: ${esc(TITOLARE.paese)}. If you are a consumer, you keep the protections of the country where you live, which nothing here can take away.`
      : 'The applicable law will be stated together with the details of whoever runs the app. If you are a consumer, you keep the protections of the country where you live.',
    'If these terms change, you will find it written here with the date at the bottom. Continuing to use the app after a change means accepting it; if you do not agree, you can leave the league or delete your account.',
  ])}
      ${blocco('Honesty about this page', [
    'This text also describes the intentions of the project and is written to be understood: it is not a contract drafted by a lawyer.',
  ])}
      ${piede()}
    </main>`;
  },
};

/**
 * Cancellare l'account, spiegato anche a chi NON ha l'app aperta (come
 * src/views/legali.js: due strade, una dall'app e una dal web senza accesso).
 * Il testo dice quello che fa davvero elimina_profilo (migrazione 010),
 * compreso il caso in cui si ferma.
 */
export const cancella = {
  title: 'Delete your account', appbar: 'back', sub: () => 'Two ways, and what happens to your data',
  render() {
    return `<main class="a-body">
      ${blocco('Which app this is about', [
    `This page is about <b>FantaTitano Malta</b>, the fantasy football game on the Malta Premier League at <b>malta.fantatitano.site</b>${titolareCompilato() ? `, published by ${esc(TITOLARE.nome)}` : ''}.`,
    'It applies to the account you use to log in to the app: the e-mail address and name you chose.',
  ])}
      ${blocco('From the app, in a minute', [
    'Open <b>Profile</b> from the bottom bar, scroll down to <b>Delete profile</b> and confirm. Nobody needs to approve it: the deletion is immediate.',
    'Before deleting, you can <b>download your data</b> from the same screen, in a file that stays with you.',
  ])}
      ${blocco('Without opening the app', [
    `Write to <b>${contatto()}</b> from the address you signed up with, asking to delete your FantaTitano Malta account. That address is only used to recognise you: any other address could be anyone.`,
    'The request is carried out <b>within 30 days</b>, usually much sooner. If you get no answer, write again: there is no form to fill in.',
  ])}
      ${blocco('What is deleted', [
    'Your <b>profile</b>: e-mail address and name.',
    'Your <b>teams in every league</b>, with squads, line-ups handed in, noticeboard messages and open disputes.',
    'The <b>notification addresses</b> of your devices, if you turned notifications on.',
    'The <b>leagues where you were the only member</b>: without you they would be empty, and nobody reopens an empty league.',
  ])}
      ${blocco('What stays, and why it is not an oversight', [
    'The <b>log of changes to the ratings</b> and who froze a round stay, <b>without your name attached</b>: they are the proof of how a score came about, and they are needed by the others in the league, not by you.',
    'The <b>results of rounds already closed</b> stay in the league\'s history, for the same reason: standings with the played matches taken out are not standings any more.',
  ])}
      ${blocco('One case where the deletion stops', [
    'If you are <b>the admin of a league where someone else plays</b>, the app does not delete you and tells you why: you would disappear and leave a league with nobody to run it. Hand the league to someone else, or delete it, and then delete your account.',
  ])}
      ${blocco('Deleting only part of it, without closing the account', [
    '<b>Leaving a league</b> (My leagues, then the exit icon next to the league) takes away your team in that league: squad, line-ups handed in and disputes go with it. Your account and your other leagues stay as they are.',
    `For any other request — deleting a specific piece of data without closing the account — write to <b>${contatto()}</b> from the address you signed up with. It is carried out <b>within 30 days</b>.`,
  ])}
      ${blocco('If you are a player', [
    `If you play in the Malta Premier League and do not want to appear in the game, write to <b>${contatto()}</b>: you will be shown only as “Player”, with your role and club.`,
  ])}
      ${blocco('More about your data', [
    `What the app keeps and why is explained in the privacy notice, at ${esc('malta.fantatitano.site/privacy.html')}.`,
  ])}
    </main>`;
  },
};

export const archiviazione = {
  title: 'Cookies and local storage', appbar: 'back', sub: () => 'What stays on this device',
  render() {
    const chiavi = [
      ['fcs:prefs', 'theme, language, reminders, the league you opened last'],
      ['fcs:auth', 'which sign-in system the app uses'],
      ['fcs:email', 'the e-mail remembered on the sign-in screen, if you asked for it'],
      ['sb-…-auth-token', 'your sign-in session, so you do not have to log in every time you open the app. It goes when you log out'],
      ['fcs:invito, fcs:da', 'if you arrived from an invite link: the league code and who sent it, until you join (two weeks at most)'],
    ];
    return `<main class="a-body">
      ${blocco('No banner, and why', [
    'This app <b>uses no cookies</b>: none for profiling and none for statistics. There is no traffic analytics and no third-party tool following you.',
    'It uses the local storage of your browser, only for technical things the app needs to work the way you left it. That is why no window asks for your consent: it is not required for storage that is strictly necessary, and asking anyway would only get in your way.',
    'Fonts, images, the intro video and the library that talks to the server are served by this site itself: <b>when the app opens, no request goes outside this site</b> except the one to our server, which is needed to log you in.',
  ])}
      ${blocco('What is inside, entry by entry', [
    ...chiavi.map(([k, d]) => [`<code>${k}</code>`, d]),
    'A few other entries starting with <code>fcs:</code> hold small interface notes, such as favourites, messages already seen or a copy of the match data, so the app does not download it again when nothing has changed.',
  ])}
      ${blocco('Where it does not go', [
    'All of this stays on this device, in this browser, and other sites cannot read it. The app uses it to work; it is not sent anywhere as it is.',
    'In sessionStorage, which empties by itself when you close the tab, there are only small technical flags, for example which public league you tapped, to open the right form.',
  ])}
      ${blocco('How to delete it', [
    'From <a href="#/impostazioni">Profile</a> you can log out: the session goes.',
    'To remove everything else, clear the data of this site in your browser settings, or uninstall the app if you added it to your home screen. Your account and your teams stay on the server until you delete them (see <a href="#/cancella-account">Delete your account</a>).',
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
    'Fixtures, results, match events and player names are used as <b>statistical data</b>: public facts about the matches (who played, who scored, the cards) taken from the official match reports of the <b>Malta Football Association</b> (MFA Match Centre), and here only reorganised and counted. Player roles and market values come from public <b>Transfermarkt</b> squad pages.',
    'Names of clubs and players appear only to describe who played and how, as newspapers and statistics sites do. FantaTitano Malta is not affiliated with, endorsed or sponsored by the Malta Football Association, the Malta Premier League or the clubs, and does not use their logos: the club badges in the app are placeholders with the club initials. We have asked the Malta Football Association and the Malta Premier League for permission.',
    `If the MFA, the Malta Premier League, a club or a player has comments on how this data appears, write to ${contatto()}. Players who do not want to appear will be shown only as “Player”, with their role and club.`,
  ])}
      ${blocco('Third-party software', [
    ['Database library', 'for data and sign-in, open source under the MIT licence; its copyright notice is in the file inside the app. It is a fixed version, served by this site: it is not requested from any external network.'],
    ['Lato, IBM Plex Mono and Anton', 'the fonts, under the SIL Open Font License 1.1, which allows them to be redistributed: the files are served by this site.'],
    'The rest of the app is written for this project without frameworks or libraries: no other third-party code runs on this page.',
  ])}
      ${blocco('Images and characters', [
    'The Valletta header image, the sign-in image and the intro video were generated with AI image and video models for FantaTitano Malta.',
    '<b>FENEK</b>, the Kelb tal-Fenek in a hoodie, is the FantaTitano Malta mascot, drawn for this project.',
    'The player caricatures you can choose as an avatar are original, created for this project: each one is different and none shows a real person.',
    'Badges and kits uploaded by players stay with whoever uploaded them: the app shows them only to the others in their league.',
    'The logo and the pitch were drawn for this project.',
    'The icons (menu, match events, bottom bar) were drawn for FantaTitano in October 2026.',
  ])}
      ${piede()}
    </main>`;
  },
};
