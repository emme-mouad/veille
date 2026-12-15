# Veille informatique — L'IA, une arme à double tranchant pour la cybersécurité

Veille réalisée dans le cadre du BTS SIO option SLAM (lycée Lamartine, Mâcon) : comment l'intelligence artificielle change la cybersécurité, du côté des **attaquants**, des **défenseurs** et des **développeurs**.

**Site :** https://emme-mouad.github.io/veille/ · **Portfolio :** https://emme-mouad.github.io/

## Organisation

| Étape | Comment |
|---|---|
| **Collecte** | Chaque semaine, la GitHub Action [`collecte-hebdo.yml`](.github/workflows/collecte-hebdo.yml) lit les flux RSS de [`sources.json`](sources.json) et garde les articles qui parlent à la fois d'IA et de sécurité (filtre par mots-clés). |
| **Triage** | Un assistant IA fait un pré-tri : il retire les doublons et le hors-sujet, puis regroupe le reste par axe. Je choisis ensuite les articles à garder : lien avec le sujet, source fiable, information nouvelle. |
| **Stockage** | Les listes complètes sont archivées dans les [issues](https://github.com/emme-mouad/veille/issues?q=label%3Aveille), une par semaine. Les articles retenus sont dans [`fiches.json`](fiches.json), avec un résumé et mon avis. |
| **Diffusion** | Le site, relié à mon portfolio, et LinkedIn pour les articles les plus importants. |

## Ajouter un article

Copier ce bloc dans le tableau `"fiches"` de `fiches.json` (séparer les articles par une virgule). Le schéma, les filtres et les compteurs du site se mettent à jour tout seuls.

```json
{
  "date": "2026-12-04",
  "titre": "Titre de l'article",
  "source": "Nom du site",
  "langue": "fr",
  "url": "https://lien-vers-l-article",
  "axe": "attaquants",
  "partie": "agents",
  "motsCles": ["mot-clé 1", "mot-clé 2"],
  "contexte": false,
  "resume": "2 ou 3 phrases : de quoi parle l'article.",
  "avis": "1 ou 2 phrases : pourquoi c'est important et ce que j'en pense."
}
```

- `date` : date de l'article, au format `AAAA-MM-JJ`.
- `axe` et `partie` : identifiants définis dans [`theme.json`](theme.json).

| `axe` | `partie` |
|---|---|
| `attaquants` | `agents`, `phishing`, `failles` |
| `defenseurs` | `detection`, `recherche`, `regles` |
| `developpeurs` | `code`, `outils`, `dependances` |

- `contexte` : `true` pour un événement d'avant la veille, affiché dans la section « Contexte ».

## Lancer la collecte

- **À la main sur GitHub** : onglet *Actions* → *Collecte hebdomadaire* → *Run workflow*.
- **En local, sans créer d'issue** (Node 18 ou plus) : `node scripts/collecte.mjs --dry-run`

Pour ajouter une source ou changer les mots-clés, modifier `sources.json`. `"securite": true` indique une source déjà spécialisée en sécurité : il suffit alors que l'article parle d'IA.

## Structure

```
index.html                 page de la veille
assets/                    styles, script et icône (même style que le portfolio)
theme.json                 schéma du sujet : axes et parties
fiches.json                les articles retenus
sources.json               flux RSS suivis et mots-clés
scripts/collecte.mjs       collecte des articles et création de l'issue
.github/workflows/         Action hebdomadaire
```
