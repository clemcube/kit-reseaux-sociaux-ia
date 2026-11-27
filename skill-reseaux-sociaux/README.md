# Skill « réseaux sociaux » pour Claude Code

Un skill que Claude Code charge tout seul dès que vous parlez de vos réseaux sociaux. Il prépare la semaine de posts, décline une idée pour Instagram, Facebook et LinkedIn, contrôle chaque texte avant que vous le voyiez, et fait le bilan des chiffres pour améliorer la semaine suivante. Rien ne part sans votre accord.

## 1. Télécharger et installer

**Télécharger.** Sur la page GitHub du kit : bouton vert **Code**, puis **Download ZIP**. Décompressez : vous obtenez un dossier dont le nom finit par `-main`. Le skill est dans son sous-dossier `skill-reseaux-sociaux/reseaux-sociaux/`.

**Il vous faut** [Claude Code](https://claude.com/claude-code) et Python 3 :
- Mac : Python 3 est fourni par les « outils de ligne de commande » d'Apple. Si vous ne les avez pas, la première commande `python3` ouvre une fenêtre qui propose de les installer : acceptez (quelques minutes, gratuit).
- Windows : installez Python depuis python.org et cochez « Add python.exe to PATH » pendant l'installation. Sous Windows, la commande s'appelle `py` (ou `python`) au lieu de `python3`.
- Linux : Python 3 est en général déjà là (`python3 --version`).

**Installer, le plus simple (tous systèmes).** Ouvrez Claude Code dans le dossier du kit (le dossier `-main`) et demandez-lui :

```
Installe le skill skill-reseaux-sociaux/reseaux-sociaux de ce dossier dans mes skills Claude Code (dossier .claude/skills de mon dossier personnel), puis lance ses tests.
```

**Installer à la main**, depuis un terminal ouvert dans le dossier du kit :

Mac ou Linux :
```
mkdir -p ~/.claude/skills
cp -R skill-reseaux-sociaux/reseaux-sociaux ~/.claude/skills/
python3 ~/.claude/skills/reseaux-sociaux/scripts/test_controle_reseau.py
```

Windows (PowerShell) :
```
New-Item -ItemType Directory -Force "$HOME\.claude\skills"
Copy-Item -Recurse skill-reseaux-sociaux\reseaux-sociaux "$HOME\.claude\skills\"
py "$HOME\.claude\skills\reseaux-sociaux\scripts\test_controle_reseau.py"
```

La dernière ligne affichée par les tests doit être `OK`. Redémarrez Claude Code pour qu'il voie le nouveau skill.

## 2. Configurer

Ouvrir `.claude/skills/reseaux-sociaux/marques/ma-marque.md` (dans votre dossier personnel) et remplir les crochets : ce que vous vendez, à qui, votre façon de parler, les preuves que vous avez le droit de citer, les mots que vous ne voulez jamais voir, vos comptes et vos horaires de publication. La section « Réglages du contrôle » règle l'avertissement de longueur des posts LinkedIn perso.

Plus simple : demandez à Claude de le faire avec vous.

```
Remplis avec moi la fiche marques/ma-marque.md du skill reseaux-sociaux. Pose-moi toutes tes questions en une fois.
```

Plusieurs marques : une fiche par marque (`marques/restaurant-du-port.md`, `marques/mon-logiciel.md`...).

Vos posts, calendrier et bilans vivent dans le dossier `reseaux-sociaux-donnees` de votre dossier personnel, créé au premier usage. Le skill ne garde rien ailleurs.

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

Claude vous montre chaque post en entier, avec ses sources et l'horaire proposé. Vous dites « ok pour le post Instagram de mardi », et seulement celui-là avance. LinkedIn se programme toujours par vous, dans LinkedIn : Claude prépare le texte.

## Aller plus loin

- Trois packs de skills publics et gratuits complètent celui-ci : section « Skills compatibles » de `reseaux-sociaux/SKILL.md`.
- Programmer Instagram et Facebook sans ouvrir Meta Business Suite : dossier `publication-reseaux/` du kit (bêta, demande d'être à l'aise avec un terminal).
- Le contrôleur seul, sur un texte : `python3 ~/.claude/skills/reseaux-sociaux/scripts/controle_reseau.py instagram ma-marque legende.txt` (réseaux : `instagram`, `facebook`, `linkedin-perso`, `linkedin-page` ; `py` au lieu de `python3` sous Windows).
