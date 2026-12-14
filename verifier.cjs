/* ---------------------------------------------------------------------------
   LE GARDE-FOU DU SITE.

   Deux fichiers de ce projet s'appellent index.html : la vitrine, 14 Ko, et
   l'application, 509 Ko. Ils vivent dans deux depots differents, mais on les
   depose a la main, souvent entre deux clients, et le 7 novembre 2026 le
   mauvais est parti : pendant une heure, frendo.ch a demande un mot de passe
   aux visiteurs au lieu de leur presenter Frendo.

   Un marqueur de couleur dans le fichier n'aurait rien change : au moment de
   le glisser dans GitHub, on ne voit pas son contenu. Il faut donc que la
   verification soit faite par la machine, et qu'elle BLOQUE.

   Ce script s'execute a chaque publication. S'il sort en erreur, Vercel
   annule le deploiement et garde le site precedent en ligne. Mieux vaut un
   deploiement rouge qu'un site remplace.
--------------------------------------------------------------------------- */

const fs = require('fs');

const PAGE = 'index.html';
const PAGES_ATTENDUES = ['index.html', 'fonctions.html', 'conditions.html', 'confidentialite.html'];

/* Signes qui n'existent que dans l'application. Un seul suffit a condamner. */
const SIGNES_APPLICATION = ['APP_VERSION', 'manifest.webmanifest', 'MOT DE PASSE', 'API_LOT'];

/* Signes que la vitrine est bien la vitrine. */
const SIGNES_SITE = ['Tous vos réseaux', 'fonctions.html'];

function echec(titre, details) {
  console.error('\n────────────────────────────────────────────────────────');
  console.error('  PUBLICATION REFUSÉE — ' + titre);
  console.error('────────────────────────────────────────────────────────');
  details.forEach((l) => console.error('  ' + l));
  console.error('');
  console.error('  Le site en ligne n\'a PAS été modifié : il reste intact.');
  console.error('  Reprenez le bon fichier et publiez-le à nouveau.');
  console.error('────────────────────────────────────────────────────────\n');
  process.exit(1);
}

if (!fs.existsSync(PAGE)) {
  echec('index.html est absent', ['Le fichier index.html ne se trouve pas à la racine du dépôt.']);
}

const texte = fs.readFileSync(PAGE, 'utf8');
const taille = Buffer.byteLength(texte);

const intrus = SIGNES_APPLICATION.filter((s) => texte.indexOf(s) !== -1);
if (intrus.length) {
  echec("c'est l'APPLICATION qui a été déposée, pas le site", [
    'index.html contient ' + intrus.join(', ') + ' — ce sont des marques de l\'application Frendo.',
    'Taille du fichier déposé : ' + Math.round(taille / 1024) + ' Ko. La vitrine en fait environ 14.',
    '',
    'Ce fichier-là va dans le dépôt « poster », dossier public/.',
    'Le site attend l\'autre : celui dont le titre est',
    '« Frendo — tous vos réseaux, un seul ami ».',
  ]);
}

const manquants = SIGNES_SITE.filter((s) => texte.indexOf(s) === -1);
if (manquants.length) {
  echec('index.html ne ressemble pas à la vitrine', [
    'Introuvable dans le fichier : ' + manquants.map((m) => '« ' + m + ' »').join(', ') + '.',
    'Taille : ' + Math.round(taille / 1024) + ' Ko.',
    '',
    'Si vous avez volontairement réécrit la page, corrigez ces repères',
    'dans verifier.js — ils sont là pour vous protéger, pas pour vous bloquer.',
  ]);
}

const absentes = PAGES_ATTENDUES.filter((p) => !fs.existsSync(p));
if (absentes.length) {
  echec('il manque des pages', [
    'Absentes du dépôt : ' + absentes.join(', ') + '.',
    'Le menu du site renvoie vers elles : les visiteurs tomberaient sur une erreur.',
  ]);
}

/* ---------------------------------------------------------------------------
   Les versions de langue. Chaque page existe cinq fois : le francais a la
   racine, les quatre autres dans leur dossier. Si l'une manque, le menu du
   site renvoie les visiteurs vers une erreur, et Google indexe une langue
   qui n'existe plus. Mieux vaut bloquer la publication.
--------------------------------------------------------------------------- */

const LANGUES = ['en', 'de', 'it', 'es'];
const trous = [];
LANGUES.forEach(function (lg) {
  PAGES_ATTENDUES.concat('securite.html').forEach(function (p) {
    const chemin = lg + '/' + p;
    if (!fs.existsSync(chemin)) { trous.push(chemin + ' : absente'); return; }
    const t = fs.readFileSync(chemin, 'utf8');
    if (t.indexOf('hreflang="x-default"') === -1) trous.push(chemin + ' : pas de balises hreflang');
    if (t.indexOf('lang="' + lg + '"') === -1) trous.push(chemin + ' : la langue de la page n\'est pas ' + lg);
  });
});
if (trous.length) {
  echec('les versions de langue sont incompletes', trous.concat([
    '',
    'Les vingt pages de langue sont produites ensemble : deposez-les toutes,',
    'ou aucune. La version en ligne reste intacte.',
  ]));
}

['robots.txt', 'sitemap.xml'].forEach(function (f) {
  if (!fs.existsSync(f)) echec(f + ' est absent', [
    'Sans ' + f + ', les robots de Google et des assistants ne trouvent',
    'pas les versions de langue du site.',
  ]);
});

/* Les donnees structurees doivent rester du JSON valide. Le 14 decembre 2026,
   une correction de texte posee apres coup a traverse ce bloc et l'a casse sur
   les cinq pages de tarifs : Google ignorait alors le prix et les questions,
   sans que rien ne se voie a l'ecran. Une page qui s'affiche parfaitement peut
   etre illisible pour les machines — d'ou ce controle. */
var brisees = [];
function parcourir(dossier) {
  fs.readdirSync(dossier, { withFileTypes: true }).forEach(function (e) {
    var chemin = dossier === '.' ? e.name : dossier + '/' + e.name;
    if (e.isDirectory()) { if (e.name !== '.git') parcourir(chemin); return; }
    if (!e.name.endsWith('.html')) return;
    var texte = fs.readFileSync(chemin, 'utf8');
    var re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, m;
    while ((m = re.exec(texte))) {
      try { JSON.parse(m[1]); } catch (err) { brisees.push(chemin + ' — ' + err.message); }
    }
  });
}
parcourir('.');
if (brisees.length) {
  echec('donnees structurees illisibles', brisees.concat([
    '',
    'Google et les assistants IA ne liront ni le prix ni les questions de ces',
    'pages. Corrigez le bloc <script type="application/ld+json"> avant de publier.',
  ]));
}

console.log('Vérification du site : index.html fait ' + Math.round(taille / 1024) +
  ' Ko et porte bien les marques de la vitrine. Les ' + PAGES_ATTENDUES.length +
  ' pages sont présentes, dans les cinq langues. Publication autorisée.');
