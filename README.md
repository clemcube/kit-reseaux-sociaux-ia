# Kit réseaux sociaux et référencement avec Claude

[![tests](https://github.com/clemcube/kit-reseaux-sociaux-ia/actions/workflows/tests.yml/badge.svg)](https://github.com/clemcube/kit-reseaux-sociaux-ia/actions/workflows/tests.yml)

Vous lancez votre activité et vous voulez deux choses : publier régulièrement sur Instagram, Facebook et LinkedIn sans y passer vos soirées, et qu'on vous trouve sur Google et dans les réponses des IA (ChatGPT, Perplexity, Gemini). Ce kit rassemble la méthode qu'on utilise pour ça avec Claude, rendue générique : à vous de la remplir avec votre marque.

## Ce qu'il contient

| Dossier ou fichier | À quoi ça sert | Pour qui |
|---|---|---|
| `PROMPT-REFERENCEMENT.md` | un prompt à coller dans Claude : il vous pose ses questions, fait l'état des lieux de votre site, puis un plan priorisé, fait lui-même ce qu'il peut et vous dit ce qui reste à faire de votre côté, avec le temps estimé | tout le monde, même sans rien installer (claude.ai suffit) |
| `skill-reseaux-sociaux/` | un skill pour Claude Code : il prépare votre semaine de posts, décline une idée par réseau, contrôle chaque texte avant que vous le voyiez, et fait le bilan des chiffres | qui utilise Claude Code |
| `publication-reseaux/` | **bêta** : un petit service gratuit (Cloudflare) qui publie vos posts Instagram et Facebook à l'heure prévue, par l'API officielle de Meta | qui est à l'aise avec un terminal ; facultatif |

## Télécharger le kit

1. Sur la page GitHub du kit, cliquez sur le bouton vert **Code**, puis sur **Download ZIP**.
2. Ouvrez le fichier téléchargé : il se décompresse en un dossier dont le nom finit par `-main`.
3. C'est ce dossier qu'on appelle « le dossier du kit » dans la suite : il contient ce README, `PROMPT-REFERENCEMENT.md`, `skill-reseaux-sociaux/` et `publication-reseaux/`. Rangez-le où vous voulez (Documents, par exemple).

Pour le prompt de référencement, ce téléchargement est même facultatif : ouvrez `PROMPT-REFERENCEMENT.md` directement sur GitHub et copiez-le.

## Par où commencer (3 étapes)

1. **Le référencement d'abord.** Ouvrez `PROMPT-REFERENCEMENT.md`, copiez le prompt (tout ce qui suit la ligne « DÉBUT DU PROMPT ») et collez-le dans Claude. Répondez à ses questions en une fois. Comptez une heure pour la première séance, puis 30 minutes par semaine.
2. **Les réseaux ensuite.** Installez le skill en suivant `skill-reseaux-sociaux/README.md` (5 à 10 minutes ; le plus simple est de demander à Claude Code de l'installer depuis le dossier du kit), remplissez votre fiche de marque avec Claude (30 minutes), puis demandez-lui : « Qu'est-ce que je poste cette semaine ? ».
3. **La publication automatique, plus tard et seulement si besoin.** Au début, programmez vos posts vous-même dans Meta Business Suite et LinkedIn : c'est gratuit et sans risque. Le service `publication-reseaux/` sert quand vous publiez beaucoup sur Instagram et Facebook ; il est en bêta, lisez son avertissement.

## Les règles qui ne bougent pas

- Rien ne se publie sans votre accord écrit, post par post.
- Aucun outil payant sans que vous ayez vu le prix.
- Aucun faux avis, aucune astuce interdite par Google, aucune automatisation des interfaces de Google, de ChatGPT ou de LinkedIn (leurs conditions d'utilisation l'interdisent).
- Vos mots de passe, codes de vérification et paiements restent entre vos mains : Claude ne les demande jamais.

Les chiffres et les règles des plateformes cités dans le kit ont été relevés en novembre 2026, avec leur source. Elles changent souvent : revérifiez un chiffre de plus de trois mois avant de vous appuyer dessus.

## Tests

Les deux suites de tests (contrôleur du skill en Python, service en Node) tournent à chaque modification du dépôt (`.github/workflows/tests.yml`).

## Licence

MIT (fichier `LICENSE`), au nom des auteurs du kit. Les packs de skills publics cités dans le kit ont leur propre licence (MIT au 27/11/2026) et ne sont pas inclus.
