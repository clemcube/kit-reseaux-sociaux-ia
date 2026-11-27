# Skill « réseaux sociaux » pour Claude Code

Un skill que Claude Code charge tout seul dès que vous parlez de vos réseaux sociaux. Il prépare la semaine de posts, décline une idée pour Instagram, Facebook et LinkedIn, contrôle chaque texte avant que vous le voyiez, et fait le bilan des chiffres pour améliorer la semaine suivante. Rien ne part sans votre accord.

## 1. Installer

Il faut [Claude Code](https://claude.com/claude-code) et Python 3 (déjà présent sur Mac et Linux ; sur Windows, l'installer depuis python.org).

Copier le dossier `reseaux-sociaux` dans le dossier des skills de Claude Code :

```
mkdir -p ~/.claude/skills
cp -R reseaux-sociaux ~/.claude/skills/
```

Vérifier que le contrôleur fonctionne :

```
python3 ~/.claude/skills/reseaux-sociaux/scripts/test_controle_reseau.py
```

La dernière ligne doit être `OK`.

## 2. Configurer

Ouvrir `~/.claude/skills/reseaux-sociaux/marques/ma-marque.md` et remplir les crochets : ce que vous vendez, à qui, votre façon de parler, les preuves que vous avez le droit de citer, les mots que vous ne voulez jamais voir, vos comptes et vos horaires de publication.

Plus simple : demandez à Claude de le faire avec vous.

```
Remplis avec moi la fiche marques/ma-marque.md du skill reseaux-sociaux. Pose-moi toutes tes questions en une fois.
```

Plusieurs marques : une fiche par marque (`marques/restaurant-du-port.md`, `marques/mon-logiciel.md`...).

Vos posts, calendrier et bilans vivent dans `~/reseaux-sociaux-donnees/`, créé au premier usage. Le skill ne garde rien ailleurs.

## 3. Lancer

Ouvrez Claude Code dans n'importe quel dossier et parlez normalement. Exemples :

```
Qu'est-ce que je poste cette semaine pour ma-marque ?
```

```
J'ai cette idée : les restaurateurs perdent des réservations pendant le coup de feu. Fais-en un post Instagram, Facebook et LinkedIn.
```

```
Contrôle cette légende avant que je la publie sur Instagram : [collez le texte]
```

```
C'est lundi : fais le bilan de la semaine dernière. Voici l'export des statistiques de Meta Business Suite : [collez ou joignez]
```

```
Réponds en brouillon aux commentaires de mon dernier reel : [collez les commentaires]
```

Claude vous montre chaque post en entier, avec ses sources et l'horaire proposé. Vous dites « ok pour le post Instagram de mardi », et seulement celui-là est programmé.

## Aller plus loin

- Trois packs de skills publics et gratuits complètent celui-ci : section « Skills compatibles » de `reseaux-sociaux/SKILL.md`.
- Programmer Instagram et Facebook sans ouvrir Meta Business Suite : dossier `publication-reseaux/` du kit (bêta, demande d'être à l'aise avec un terminal).
- Le contrôleur seul, sur un texte : `python3 ~/.claude/skills/reseaux-sociaux/scripts/controle_reseau.py instagram ma-marque legende.txt` (réseaux : `instagram`, `facebook`, `linkedin-perso`, `linkedin-page`).
