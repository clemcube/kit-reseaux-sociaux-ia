# Bilan

Un bilan se rend en lignes (un post par ligne, ses chiffres, la date du relevé), jamais en compteur ou en résumé.

## Quand

- **Relevés échus** : au début de chaque mode Semaine et de chaque bilan, faire tous les relevés dont la date est passée (colonnes « Relevé » de `Calendrier.md`).
- **Chaque lundi** : bilan de la semaine précédente dans `Bilans/AAAA-Sxx.md` (modèle `Modèle de bilan.md`), puis mise à jour du fichier d'apprentissages de la marque.
- **Point d'étape** fixé par l'humain (par exemple tous les mois) : bilan complet depuis le dernier point, et décision sur ce qu'on garde.

## Relever en une passe

- **Instagram et Facebook** : Meta Business Suite, Statistiques, Contenu, période 28 jours. Un seul tableau couvre tous les posts. Colonnes Instagram : date, type, titre, vues, couverture, interactions, commentaires, partages, enregistrements, abonnés gagnés, durée moyenne ; Facebook : vues, spectateurs, partages, durée moyenne, vues de 3 s. La durée de visionnage fine reste dans l'appli.
- **Service de publication du kit** (s'il est en ligne) : `node scripts/mesures.mjs --depuis AAAA-MM-JJ --sortie bilan.md` rend le même tableau, relevé chaque lundi matin.
- **LinkedIn** : statistiques de chaque post (impressions, commentaires, republications), et pour la page, l'onglet Statistiques.
- **Prises de contact** : messages entrants, demandes du formulaire, démos ou rendez-vous, avec le post d'origine quand on le connaît (lien avec paramètre `utm_source`, question « comment nous avez-vous connus ? »).

Les partages et enregistrements faits par l'équipe elle-même se retirent des chiffres. Le juge final est celui de la fiche marque (demandes, messages, rendez-vous), pas les impressions.

## Lire un chiffre

- Comparer un post à la médiane du compte, écrite en tête du fichier d'apprentissages et recalculée à chaque bilan. Jamais à un autre compte.
- Un essai (même vidéo, autre accroche) se compare à sa version d'origine.
- Un écart vu sur moins de trois posts reste une « piste ».
- Ne comparer que des posts publiés à des heures et des rangs dans la journée comparables (premier post du jour contre premier post du jour).

## Écrire les apprentissages

Le fichier d'apprentissages de la marque a la médiane en tête et trois sections ; chaque ligne est datée et cite les posts qui la fondent :
- **Ce qui marche** : à refaire.
- **À arrêter** : à ne plus proposer.
- **À tester** : l'essai suivant, un seul à la fois.

Le mode Semaine lit ce fichier avant de proposer quoi que ce soit.
