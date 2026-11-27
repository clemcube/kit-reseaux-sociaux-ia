# Du noyau aux versions par réseau

## Le noyau

| Case | Question | Exemple (logiciel pour restaurants) |
|---|---|---|
| Lecteur final | Qui achète au bout ? Un seul. | gérant d'un restaurant indépendant de 20 à 80 couverts |
| Scène | Quel moment vécu il reconnaît dans la première seconde ? | samedi 20 h 45, le téléphone sonne pendant le coup de feu, personne ne décroche |
| Fait | Quel fait sourcé et daté porte le post ? | source primaire lue, avec sa date |
| Service | Quel service nommé règle ce souci ? | « les réservations arrivent seules dans le planning, même pendant le service » |
| Action | Que fait le lecteur ensuite ? | un mot en message contre une ressource gratuite (modèle de planning à imprimer) |

Une vidéo d'information peut ouvrir tout public et finir sur le lecteur final : le lecteur de la case est celui de la fin.

Avant d'écrire, deux questions : qui va commenter, avec quel avis ? Qui hors du réseau a une raison de republier ? Si la réponse est « personne », changer d'angle. Un post centré sur soi (une erreur qu'on a corrigée, un chiffre dont on est fier) donne rarement envie de commenter ; un post où le lecteur a un avis à donner (« grand groupe ou indépendant ? ») si.

## Une version par réseau

| | Instagram | Facebook | LinkedIn perso (fondateur) | LinkedIn page |
|---|---|---|---|---|
| Format d'abord | reel ; carrousel pour une liste ou une méthode | le même média, légende propre | texte seul ou document PDF | document PDF, multi-images, texte |
| Légende | la phrase utile tient dans ~125 caractères (avant le « ... plus ») | courte, une idée | 600 à 900 caractères | 3 000 au plus |
| Accroche | la scène dès la première seconde, son coupé | la même scène, en clair | les 200 premiers caractères répondent seuls à une question qu'on poserait à une IA | le bénéfice client en première ligne |
| Demande | « Commentez MOT » contre une ressource gratuite et concrète ; sinon une vraie question en commentaire | « Écrivez MOT en message » (Facebook déclasse les demandes de commentaire) | une vraie question à coût nul | l'action vers la bonne page |
| Lien cliquable | en bio (vérifier que la bio pointe vers la bonne page avant parution) ; un domaine écrit en toutes lettres reste possible | en message ou en commentaire | en premier commentaire | dans le post |
| Hashtags | 3 au plus, mots-clés dans la légende | aucun utile | 3 de sujet | 3 au plus |
| Mentions IA | en fin de légende | en fin de légende | sans objet sauf média IA | sans objet sauf média IA |

Réécrire chaque version : même noyau, autre accroche, autre longueur. Le contrôleur ne voit pas la recopie ; la relecture la voit.

Les 600 à 900 caractères du LinkedIn perso sont une règle de lisibilité (une idée par post), pas une loi de l'algorithme : un post plus long se justifie par écrit dans la fiche.

## Légende et demande (Instagram, Facebook)

Ces règles valent pour tout post Instagram et Facebook, pas seulement les reels.

- **Couverture d'un reel** : une image de la vidéo et une question en titre, lisible en petit.
- **Première ligne** : « Avec le son. » quand le son porte l'histoire, puis la scène.
- **Une astuce vraie et utile tout de suite** : c'est la raison d'enregistrer le post.
- **Des mots que la recherche lit** : le métier, le problème, la ville si elle compte (« planning de salle », « réservations restaurant »). Instagram cherche dans les légendes ; les hashtags ne portent plus la portée.
- **Une seule demande, avec une raison d'agir.** Un mot-clé ne fait réagir que s'il rapporte une ressource gratuite et concrète envoyée en message : une liste, un modèle, une fiche à imprimer. Ordre de grandeur relevé en novembre 2026 sur deux comptes francophones qui pratiquent le mot-clé : quelques centaines de commentaires par post avec une ressource, quelques dizaines avec « commentez pour qu'on en discute » [relevé non publié, à prendre comme ordre de grandeur].
- **Instagram** : « Commentez MOT ». L'humain répond sous chaque commentaire « envoyé en message », puis envoie la ressource. Un message à quelqu'un qui ne suit pas le compte arrive dans ses « demandes de message » : le dire dans la réponse, sinon il ne le voit pas.
- **Facebook** : « Écrivez MOT en message », car Facebook déclasse les publications qui réclament explicitement des commentaires, des j'aime ou des partages (règle « engagement bait » des règles de distribution de Meta, transparency.meta.com ; vue par un résultat de recherche le 27/11/2026).
- **Sans ressource à donner** : une vraie question en commentaire (« Dites votre type de cuisine en commentaire : je vous réponds avec l'erreur de planning la plus fréquente chez vous »).
- **Réponse automatique de Meta** : la tester avant la publication avec un autre compte. Constaté en novembre 2026 : elle part après une quinzaine de minutes et respecte les majuscules du mot.
- **Mentions IA** en fin de légende ; trois hashtags au plus.

## Communauté

- Commentaires reçus : Claude propose une réponse en brouillon pour chacun, par ordre d'importance (question d'un client potentiel d'abord, critique ensuite, remerciement en dernier). L'humain répond lui-même.
- Commenter chez d'autres : une remarque ou une question de métier, précise, sans lien ni offre. Vingt minutes par jour chez de vrais clients potentiels de la zone font plus qu'un post de plus.
- Messages : brouillon seulement. Claude n'ouvre pas la messagerie.

## Sans skill compatible installé

Ce skill écrit lui-même toutes les versions avec la fiche marque et ce fichier. Les packs de la section « Skills compatibles » de `SKILL.md` sont des aides, jamais une étape obligatoire :

| Besoin | Pack facultatif |
|---|---|
| Post LinkedIn perso, trouver une accroche | `linkedin-skills:linkedin-post-writer`, `linkedin-skills:linkedin-hook-extractor` |
| Matière vécue pour LinkedIn (anecdotes, chiffres, tournants) | `linkedin-skills:linkedin-interviewer` |
| Relire un brouillon contre les tics d'IA | `linkedin-skills:linkedin-humanizer --mode audit` |
| Trouver 24 à 40 idées à partir de 3 à 5 piliers | `content-matrix` de `social-media-skills` |
| Plan de contenu social, recyclage d'un long contenu | `social` de `marketingskills` |
