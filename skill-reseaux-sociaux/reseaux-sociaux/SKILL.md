---
name: reseaux-sociaux
description: "Gère les réseaux sociaux d'une ou plusieurs marques sur Instagram, Facebook et LinkedIn (page et profil perso) : quoi poster cette semaine, décliner une idée en posts par réseau, contrôler un texte avant parution, programmer après accord, bilan et statistiques qui nourrissent le plan suivant. Déclencher sur réseaux sociaux, calendrier éditorial, « qu'est-ce que je poste », post Instagram, Facebook ou LinkedIn, légende, reel, bilan d'un post."
---

# Réseaux sociaux

Le chef d'orchestre. Il cadre, écrit le noyau puis une version par réseau, contrôle, présente, programme après accord, tient le journal et ferme la boucle avec les statistiques.

Dans ce skill, « l'humain » désigne la personne qui valide les posts (le fondateur, le plus souvent).

## Avant tout

1. **Marque.** Lire `marques/<marque>.md` en entier : activité, lecteur final, voix, preuves, mots interdits, comptes, créneaux. Une demande sans marque claire : poser la question. Une fiche encore pleine de crochets : la remplir avec l'humain d'abord, en une seule salve de questions.
2. **Données.** Si `~/reseaux-sociaux-donnees/` n'existe pas, le créer :
   ```
   mkdir -p ~/reseaux-sociaux-donnees/Posts ~/reseaux-sociaux-donnees/Bilans ~/reseaux-sociaux-donnees/Temoins
   cp -n ~/.claude/skills/reseaux-sociaux/modeles/*.md ~/reseaux-sociaux-donnees/
   ```
3. **Échus.** Si des relevés de statistiques sont dus (colonnes « Relevé » de `Calendrier.md` dans le passé et vides), les faire d'abord, selon `references/bilan.md`.

Terminé quand la marque, le ou les réseaux et le lecteur final sont nommés, et qu'aucun relevé n'est en retard.

## Les cinq modes

| Mode | Quand | Livrable | Lire |
|---|---|---|---|
| **Semaine** | « qu'est-ce que je poste », plan, calendrier | lignes du calendrier (sujet, format, créneau), puis une fiche par post | `references/declinaison.md`, apprentissages de la marque |
| **Idée vers posts** | une idée, un sujet, une vidéo, une photo | une fiche post contrôlée, statut « à valider » | `references/declinaison.md`, `references/reels.md` pour une vidéo |
| **Programmer** | accord écrit de l'humain sur une fiche | post programmé, preuve relevée dans le planificateur, dates de relevé au calendrier | `references/programmation.md` |
| **Bilan** | relevés échus, chaque lundi, point d'étape | chiffres dans les fiches, bilan de semaine, apprentissages | `references/bilan.md` |
| **Communauté** | commentaires et messages reçus, commentaires à poser chez d'autres | réponses en brouillon, l'humain les envoie | `references/declinaison.md` |

## Chaîne d'un post

1. **Déjà traité ?** Chercher le sujet dans les données :
   ```
   grep -ril "<mot du sujet>" ~/reseaux-sociaux-donnees/
   ```
   Un sujet déjà paru se reprend sous un autre angle, ou s'abandonne. Terminé quand la recherche est faite et son résultat écrit dans la fiche.
2. **Noyau.** Copier `modeles/Modèle de fiche post.md` dans `~/reseaux-sociaux-donnees/Posts/AAAA-MM-JJ marque sujet.md` (date de parution prévue). Remplir : lecteur final, scène qu'il reconnaît, fait sourcé et daté, service nommé, action demandée. Terminé quand chaque case est remplie ou porte `[À CONFIRMER : quoi, auprès de qui]`.
3. **Versions par réseau.** Une version par réseau, réécrite à partir du noyau, selon le tableau de `references/declinaison.md`. Une vidéo suit d'abord `references/reels.md`.
4. **Style.** Les règles de `references/style.md`, relues sur le texte fini.
5. **Contrôle**, sur le texte final, après le style :
   ```
   python3 ~/.claude/skills/reseaux-sociaux/scripts/controle_reseau.py <reseau> <marque> fichier.txt
   ```
   Réseaux : `instagram`, `facebook`, `linkedin-perso`, `linkedin-page`. Marque : le nom de sa fiche (`ma-marque`). Sous Windows, `py` au lieu de `python3`. Le contrôleur vérifie les règles du réseau, le style commun et les mots interdits de la fiche ; il affiche aussi des avertissements, qui ne bloquent pas (longueur d'un post LinkedIn perso, réglée dans la section « Réglages du contrôle » de la fiche). Vidéo, lancement ou offre : test du spectateur naïf, protocole de `references/roles.md`. Terminé quand chaque code de sortie vaut 0 ou que chaque signalement est justifié par écrit dans la fiche. Le contrôleur repère des motifs : il ne juge ni le fond, ni les images, ni les sources.
6. **Présenter.** Montrer à l'humain chaque version entière dans un bloc de code, le chemin du média, le créneau proposé avec son jour vérifié par une commande, jamais de tête (`python3 -c "import datetime as d; print('lundi mardi mercredi jeudi vendredi samedi dimanche'.split()[d.date(2026, 12, 1).weekday()])"`, date à changer ; sous Windows, `py -c` au lieu de `python3 -c`), chaque phrase en « je » à confirmer, chaque chiffre avec sa source, chaque libellé d'interface cité avec la page qui le prouve. Statut « à valider ».

## Règles d'or

1. **Accord avant programmation.** L'humain valide la version finale, post par post. Un « go » qui suit plusieurs propositions couvre seulement celles qu'il nomme. La fiche garde la citation de l'accord, sa date et son heure.
2. **Programmer au créneau** de la fiche marque. L'heure où la séance de travail finit n'est jamais l'heure de parution.
3. **Phrase en « je » confirmée par l'humain.** Un fichier trouvé sur le disque n'est pas un fait vécu. Un chiffre vient d'une source primaire lue, avec sa date. Sans source, le texte dit moins (« parfois » plutôt que « souvent »).
4. **Claude rédige, l'humain envoie** les commentaires, les messages et les réactions. Claude n'ouvre jamais une messagerie privée.
5. **LinkedIn se programme par l'humain**, dans LinkedIn : Claude prépare le texte et le premier commentaire, il ne pilote jamais l'interface de LinkedIn, dont le contrat interdit l'automatisation (`references/reseaux-2026.md`).
6. **Vidéo, image ou voix générée par IA** : mention en fin de légende et étiquette IA de la plateforme (procédure dans `references/programmation.md`).
7. **Comptes au nom de l'entreprise ou du fondateur.** Les pages notées « à ne jamais toucher » dans la fiche marque restent intouchées.
8. **Outil ou service payant** (planificateur, API de données, générateur d'images ou de voix) : demander avant, prix écrit.
9. **Contenu original** : rien d'un projet non lancé, aucun filigrane d'une autre appli, aucun contenu de tiers repris tel quel. Instagram ne recommande plus aux non-abonnés un compte qui publie surtout du contenu non original (`references/reseaux-2026.md`).

Une décision de l'humain qui change une règle (cadence, format abandonné, créneau) va le jour même dans le « Journal des décisions » de la fiche marque, datée.

## Données

Dossier `~/reseaux-sociaux-donnees/` :
- `Calendrier.md` : une ligne par post et par réseau (date, heure, marque, réseau, format, sujet, statut, fiche, dates de relevé).
- `Posts/AAAA-MM-JJ marque sujet.md` : une fiche par idée, datée du jour de parution prévu, copiée de `Modèle de fiche post.md`.
- `Bilans/AAAA-Sxx.md` : un bilan par semaine, copié de `Modèle de bilan.md`.
- `Apprentissages - <marque>.md` : médiane du compte, ce qui marche, à arrêter, à tester, copié de `Modèle d'apprentissages.md`.
- `Temoins/` : anciens posts que personne n'a compris, pour le spectateur naïf.

Statuts : idée, brouillon, à valider, validé, programmé, publié, mesuré. La santé de la file se lit à l'âge du plus ancien post « à valider » et à la date de la dernière parution, jamais au nombre de posts en attente.

## Skills compatibles (facultatif)

Trois packs publics et gratuits, sous licence MIT (vérifié sur GitHub le 27/11/2026). Ce skill marche sans eux ; installés, ils aident pour une tâche précise. Ils écrivent en anglais par défaut : demander le rendu en français. Quand l'un d'eux propose de publier, de lire des comptes par un service tiers ou de générer des images, ne pas le laisser faire : ces options passent par des services à clé (Publora, Apify, Gemini), gratuits jusqu'à un quota puis payants, et l'automatisation de LinkedIn est interdite par son contrat (`references/reseaux-2026.md`). Tout reste en brouillon, puis repasse par l'étape 5 (contrôle) de la chaîne.

| Pack | Ce qu'il apporte | Installer (dans Claude Code) |
|---|---|---|
| [`sergebulaev/linkedin-skills`](https://github.com/sergebulaev/linkedin-skills) | rédaction de posts LinkedIn par formule d'accroche, interview pour trouver de la matière vécue, audit des tics d'IA, réponses aux commentaires | `/plugin marketplace add sergebulaev/linkedin-skills` puis `/plugin install linkedin-skills@linkedin-skills` |
| [`coreyhaines31/marketingskills`](https://github.com/coreyhaines31/marketingskills) | marketing général : contenu social, rédaction, référencement, données structurées, annuaires, visibilité dans les IA | `npx skills add coreyhaines31/marketingskills -a claude-code`, ou `/plugin marketplace add coreyhaines31/marketingskills` puis `/plugin install marketing-skills` |
| [`charlie947/social-media-skills`](https://github.com/charlie947/social-media-skills) | un socle de voix (`voice-builder`) lu par ses autres skills, matrice piliers × formats pour sortir 24 à 40 idées, profil LinkedIn | `/plugin marketplace add charlie947/social-media-skills` puis `/plugin install social-media-skills` |

Quand un de ces packs a son propre fichier de voix, lui dire : « La voix et les preuves sont dans `~/.claude/skills/reseaux-sociaux/marques/<marque>.md`. Rendu en français. Brouillon seulement, ne publie rien. »

## Références

- `references/declinaison.md` : du noyau aux versions, règles par réseau, légende et demande.
- `references/reels.md` : vidéo courte, de l'idée au jugement à 72 h.
- `references/style.md` : écrire sans les tics qui sonnent IA.
- `references/programmation.md` : service de publication du kit, Meta Business Suite, LinkedIn, étiquette IA, outils payants.
- `references/bilan.md` : relevés, lecture des chiffres, apprentissages.
- `references/reseaux-2026.md` : ce que chaque algorithme récompense, sourcé et daté.
- `references/roles.md` : missions de sous-agents, dont le spectateur naïf.
