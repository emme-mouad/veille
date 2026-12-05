# Veille informatique — L'IA, une arme à double tranchant pour la cybersécurité

Veille réalisée dans le cadre du BTS SIO option SLAM (lycée Lamartine, Mâcon) : comment l'intelligence artificielle change la cybersécurité, du côté des **attaquants**, des **défenseurs** et des **développeurs**.

**Site :** https://emme-mouad.github.io/veille/ · **Portfolio :** https://emme-mouad.github.io/

## Fonctionnement

1. **Collecte (automatique)** : chaque lundi, la GitHub Action [`collecte-hebdo.yml`](.github/workflows/collecte-hebdo.yml) lance [`scripts/collecte.mjs`](scripts/collecte.mjs). Le script lit les flux RSS de [`sources.json`](sources.json), garde les articles de la semaine qui parlent à la fois d'IA et de sécurité (filtre par mots-clés, sans IA) et ouvre une [issue](https://github.com/emme-mouad/veille/issues?q=label%3Aveille) avec la liste. L'Action ne fait aucun commit.
2. **Sélection** : je coche dans l'issue les articles intéressants et je les lis.
3. **Fiche** : pour chaque article retenu, j'ajoute une fiche dans [`fiches.json`](fiches.json) avec un résumé et mon avis. Le site se met à jour tout seul.

## Ajouter une fiche

Copier ce bloc dans le tableau `"fiches"` de `fiches.json` (séparer les fiches par une virgule) :

```json
{
  "date": "2026-12-04",
  "titre": "Titre de l'article",
  "source": "Nom du site",
  "url": "https://lien-vers-l-article",
  "axe": "attaquants",
  "contexte": false,
  "resume": "2 ou 3 phrases : de quoi parle l'article.",
  "avis": "1 ou 2 phrases : pourquoi c'est important et ce que j'en pense."
}
```

- `date` : date de l'article, au format `AAAA-MM-JJ`.
- `axe` : `attaquants`, `defenseurs` ou `developpeurs`.
- `contexte` : `true` pour un événement passé, affiché dans la section « Contexte » et non dans les fiches de la semaine.

## Lancer la collecte

- **À la main sur GitHub** : onglet *Actions* → *Collecte hebdomadaire* → *Run workflow*.
- **En local, sans créer d'issue** (Node 18 ou plus) : `node scripts/collecte.mjs --dry-run`

Pour ajouter une source ou changer les mots-clés, modifier `sources.json`. `"securite": true` indique une source déjà spécialisée en sécurité : il suffit alors que l'article parle d'IA.

## Structure

```
index.html                 page de la veille
assets/                    styles, script et icône (même style que le portfolio)
fiches.json                les fiches publiées
sources.json               flux RSS suivis et mots-clés
scripts/collecte.mjs       collecte des articles et création de l'issue
.github/workflows/         Action hebdomadaire
```
