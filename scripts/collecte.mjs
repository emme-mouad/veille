// Collecte hebdomadaire de la veille.
//
// Lit les flux RSS/Atom de sources.json, garde les articles des N derniers jours
// qui parlent à la fois d'IA et de sécurité, puis ouvre une issue GitHub avec la
// liste des articles candidats (cases à cocher). Aucune IA dans la chaîne : c'est
// un simple filtre par mots-clés. Le script ne fait aucun commit.
//
// Utilisation :
//   node scripts/collecte.mjs --dry-run   affiche l'issue sans la créer (test en local)
//   node scripts/collecte.mjs             crée l'issue (GITHUB_TOKEN et GITHUB_REPOSITORY requis)
//
// Node 18 ou plus, aucune dépendance.

import { readFile } from 'node:fs/promises';

const DRY_RUN = process.argv.includes('--dry-run');
const MAX_PAR_SOURCE = 10;
const config = JSON.parse(await readFile(new URL('../sources.json', import.meta.url), 'utf8'));

// ---------- Mots-clés ----------

// Un motif sans minuscule (IA, AI, CVE…) est sensible à la casse, sinon « j'ai » passerait pour « AI ».
function compile(motifs) {
  return motifs.map((m) => new RegExp(m, /[a-z]/.test(m.replace(/\\[a-z]/g, '')) ? 'i' : ''));
}
const RE = {
  ia: compile(config.motsCles.ia),
  securite: compile(config.motsCles.securite),
  lesDeux: compile(config.motsCles.lesDeux),
};
const trouve = (liste, texte) => liste.some((re) => re.test(texte));

function pertinent(article, source) {
  const texte = `${article.titre} ${article.resume}`;
  if (trouve(RE.lesDeux, texte)) return true;
  return trouve(RE.ia, texte) && (source.securite || trouve(RE.securite, texte));
}

// ---------- Lecture des flux ----------

function decoder(s) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function champ(bloc, ...noms) {
  for (const nom of noms) {
    const m = bloc.match(new RegExp(`<${nom}(?:\\s[^>]*)?>([\\s\\S]*?)</${nom}>`, 'i'));
    if (m) return m[1];
  }
  return '';
}

// Retire les paramètres de suivi (utm_…) pour garder des liens propres.
function propre(url) {
  return url.replace(/([?&])utm_[^&#]*/g, '$1').replace(/[?&]+(#|$)/, '$1').replace(/\?&+/, '?');
}

function lien(bloc) {
  const rss = champ(bloc, 'link').trim();
  if (rss) return propre(decoder(rss));
  // Atom : <link rel="alternate" href="…"/> de préférence, sinon le premier <link href>.
  const alt = bloc.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i)
    || bloc.match(/<link[^>]*href=["']([^"']+)["'][^>]*rel=["']alternate["']/i)
    || bloc.match(/<link[^>]*href=["']([^"']+)["']/i);
  return alt ? propre(decoder(alt[1])) : '';
}

function lireFlux(xml) {
  const blocs = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  return blocs.map((b) => ({
    titre: decoder(champ(b, 'title')),
    url: lien(b),
    date: new Date(decoder(champ(b, 'pubDate', 'published', 'dc:date', 'updated'))),
    resume: decoder(champ(b, 'description', 'summary', 'content:encoded', 'content')).slice(0, 600),
  }));
}

async function telecharger(source) {
  const ctrl = new AbortController();
  const minuteur = setTimeout(() => ctrl.abort(), 25000);
  try {
    const rep = await fetch(source.url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; veille-rss/1.0)', Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' },
    });
    if (!rep.ok) throw new Error(`HTTP ${rep.status}`);
    return lireFlux(await rep.text());
  } finally {
    clearTimeout(minuteur);
  }
}

// ---------- Dates ----------

function semaineIso(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const jour = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - jour);
  const debutAnnee = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return { semaine: Math.ceil(((t - debutAnnee) / 86400000 + 1) / 7), annee: t.getUTCFullYear() };
}
const court = (d) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' });
const long = (d) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });

// ---------- Collecte ----------

const maintenant = new Date();
const depuis = new Date(maintenant - config.jours * 86400000);
const vus = new Set();
const resultats = await Promise.all(config.sources.map(async (source) => {
  try {
    const articles = (await telecharger(source))
      .filter((a) => a.titre && a.url && !isNaN(a.date) && a.date >= depuis && a.date <= new Date(+maintenant + 86400000))
      .filter((a) => pertinent(a, source))
      .sort((a, b) => b.date - a.date);
    return { source, articles };
  } catch (e) {
    return { source, articles: [], erreur: e.name === 'AbortError' ? 'délai dépassé' : e.message };
  }
}));

// Doublons (même article repris par deux sources) : on garde la première occurrence.
const cle = (a) => a.url.replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();
for (const r of resultats) {
  r.articles = r.articles.filter((a) => {
    const k1 = cle(a), k2 = a.titre.toLowerCase();
    if (vus.has(k1) || vus.has(k2)) return false;
    vus.add(k1); vus.add(k2);
    return true;
  }).slice(0, MAX_PAR_SOURCE);
}

// ---------- Issue ----------

const { semaine, annee } = semaineIso(maintenant);
const total = resultats.reduce((n, r) => n + r.articles.length, 0);
const avec = resultats.filter((r) => r.articles.length);
const sans = resultats.filter((r) => !r.articles.length && !r.erreur);
const enPanne = resultats.filter((r) => r.erreur);
const md = (s) => s.replace(/[[\]]/g, (c) => (c === '[' ? '(' : ')'));

const titre = `Veille – semaine ${semaine} (${annee})`;
const lignes = [
  `**${total} article${total > 1 ? 's' : ''}** trouvé${total > 1 ? 's' : ''} du ${long(depuis)} au ${long(maintenant)}, dans ${avec.length} source${avec.length > 1 ? 's' : ''} sur ${resultats.length}.`,
  '',
  'Coche les articles intéressants, lis-les, puis ajoute une fiche dans `fiches.json` (voir le README). Ferme l’issue quand c’est fait.',
  '',
];
for (const r of avec) {
  lignes.push(`### ${r.source.nom}${r.source.langue === 'en' ? ' 🇬🇧' : ''}`);
  for (const a of r.articles) lignes.push(`- [ ] [${md(a.titre)}](${a.url}) · _${court(a.date)}_`);
  lignes.push('');
}
if (!total) lignes.push('_Aucun article cette semaine avec les mots-clés actuels._', '');
if (sans.length) lignes.push(`<sub>Sans résultat cette semaine : ${sans.map((r) => r.source.nom).join(', ')}.</sub>`, '');
if (enPanne.length) lignes.push(`<sub>Flux indisponibles : ${enPanne.map((r) => `${r.source.nom} (${r.erreur})`).join(', ')}.</sub>`, '');
lignes.push('<sub>Issue créée automatiquement par la collecte hebdomadaire (filtre par mots-clés, sans IA).</sub>');
const corps = lignes.join('\n');

if (DRY_RUN) {
  console.log(`# ${titre}\n\n${corps}`);
} else {
  const { GITHUB_TOKEN, GITHUB_REPOSITORY } = process.env;
  if (!GITHUB_TOKEN || !GITHUB_REPOSITORY) throw new Error('GITHUB_TOKEN et GITHUB_REPOSITORY sont requis (ou utilisez --dry-run).');
  const rep = await fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}/issues`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: titre, body: corps, labels: ['veille'] }),
  });
  if (!rep.ok) throw new Error(`Création de l'issue impossible : HTTP ${rep.status} ${await rep.text()}`);
  console.log(`Issue créée : ${(await rep.json()).html_url} (${total} articles)`);
}
