# Missions de sous-agents

Un sous-agent coûte plus qu'il n'y paraît. En lancer seulement pour : une semaine de 5 posts et plus (une plume par réseau, en parallèle), le spectateur naïf (contexte neuf obligatoire), un relevé de statistiques sur plus de 10 posts. Une seule idée se décline sans sous-agent.

Chaque mission reçoit le noyau, le nom de la marque, et les chemins ci-dessous (à écrire en chemin complet, `~` développé, dans le message au sous-agent).

## Plume Instagram et Facebook

Modèle : celui de la session.
« Écris la version Instagram (ou Facebook) de ce noyau pour la marque X. Lis `~/.claude/skills/reseaux-sociaux/marques/X.md`, `~/.claude/skills/reseaux-sociaux/references/declinaison.md` (tableau et section « Légende et demande »), `~/.claude/skills/reseaux-sociaux/references/style.md`, et pour une vidéo `~/.claude/skills/reseaux-sociaux/references/reels.md`. Contrôle : `python3 ~/.claude/skills/reseaux-sociaux/scripts/controle_reseau.py instagram X fichier.txt` jusqu'au code 0 ou à un signalement justifié. Rends le script ou les slides, la légende entière, la sortie du contrôle, et la liste des chiffres avec leur source. En français. Ne programme et ne publie rien. »

## Plume LinkedIn

Modèle : celui de la session.
« Écris la version LinkedIn (profil perso du fondateur ou page de la marque X, précisé) de ce noyau. Lis `~/.claude/skills/reseaux-sociaux/marques/X.md`, `~/.claude/skills/reseaux-sociaux/references/declinaison.md` et `~/.claude/skills/reseaux-sociaux/references/style.md`. Contrôle : `python3 ~/.claude/skills/reseaux-sociaux/scripts/controle_reseau.py linkedin-perso X fichier.txt` ou `linkedin-page X`. Rends le texte entier, le premier commentaire s'il porte un lien, la sortie du contrôle, et la liste des phrases en « je » à faire confirmer par l'humain. Ne programme et ne publie rien. »

## Spectateur naïf

Pour toute vidéo, et pour tout post qui doit toucher des inconnus (lancement, offre). Il dit si le post se comprend par quelqu'un qui le voit une fois en faisant défiler son fil.

- **Contexte neuf** : le sous-agent ne reçoit que ce qui suit, ni le noyau, ni la fiche marque, ni la conversation. Un modèle plus léger suffit.
- **Persona** : le lecteur final de la fiche marque, décrit en deux phrases concrètes, mais qui ne connaît ni la marque ni son vocabulaire. Exemple : « Tu tiens une brasserie de 50 couverts avec ton associé. Tu regardes Instagram le soir, fatigué, après le service. »
- **À l'aveugle, avec un témoin** : lui donner deux posts sans dire lequel est neuf, dans un ordre tiré au hasard : le post à tester, et un **témoin**, un ancien post que personne n'a compris (dossier `~/reseaux-sociaux-donnees/Temoins/`, script et texte à l'écran pour une vidéo). Sans ancien post raté, écrire exprès une version floue du même sujet (jargon, chute annoncée sans contexte, demande vague), et le noter dans la fiche.
- **Mission** : « Tu vois passer ces deux posts une seule fois dans ton fil, son coupé puis avec le son pour une vidéo. Pour chacun, note de 1 à 5 : 1. le sujet a-t-il un lien avec quelque chose qu'on peut acheter ? 2. la fin nomme-t-elle un service concret que tu pourrais acheter ? 3. y a-t-il une seule demande claire ? 4. chaque phrase se comprend-elle du premier coup (à l'oral pour une vidéo) ? 5. le contexte arrive-t-il avant le fait ? Puis une note globale de compréhension sur 5 et, en une ligne, ce que tu as compris. »
- **Lecture** : le témoin doit sortir à 3 ou moins, sinon le testeur est trop indulgent et le passage ne compte pas (relancer avec un persona plus pressé). Le post testé à **3 sur 5 ou moins se réécrit** ; il passe à 4 et plus. Un post qui finit raté après parution rejoint `Temoins/`.

## Relevé de statistiques

Modèle : celui de la session (il faut un navigateur piloté, ou l'humain exporte le tableau).
« Relève dans Meta Business Suite, Statistiques, Contenu, 28 jours, le tableau de tous les posts de la marque X, colonnes de `~/.claude/skills/reseaux-sociaux/references/bilan.md`, avec la date et l'heure du relevé. Rends le tableau, une ligne par post. N'ouvre aucun message privé. »
