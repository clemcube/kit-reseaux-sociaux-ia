# Programmer

Trois voies, de la plus simple à la plus outillée. Toutes passent par la même règle : un post se programme seulement après l'accord écrit de l'humain sur sa version finale.

## Avant de programmer

1. Créneau de la fiche marque, jour de la semaine vérifié par une commande (voir `SKILL.md`, étape 6).
2. Collision : ce qui est vraiment programmé se lit dans le planificateur de Meta Business Suite et l'onglet des posts programmés de LinkedIn ; le calendrier écrit peut avoir du retard. Deux posts de la même marque sur Instagram le même jour se gênent : le deuxième touche en général bien moins que le premier.
3. Fiche au statut « validé », avec la citation, la date et l'heure de l'accord.

## Voie 1 : l'humain programme, Claude prépare (gratuit, recommandé pour commencer)

Claude livre, pour chaque réseau, la légende finale dans un fichier, le média, la date et l'heure. L'humain colle et programme.

**Instagram et Facebook : Meta Business Suite** (business.facebook.com), Planificateur ou bouton « Créer une publication » / « Créer un reel ».
- Les deux comptes de la marque sont souvent cochés d'office : vérifier les deux cases.
- Légendes séparées par réseau : personnaliser le texte pour chaque plateforme dans le compositeur.
- Un reel déjà programmé ne s'édite pas pour y ajouter Facebook : créer une copie Facebook seule, mêmes date et heure, légende Facebook.
- Fuseau : vérifier celui affiché par le planificateur (en novembre 2026, il affichait « Europe/Vienna » pour un compte français : même heure que Paris).
- Étiquette IA : le compositeur web ne l'offrait pas en novembre 2026. Après parution, dans l'appli Instagram : « ... » du reel, Modifier, ajouter l'étiquette IA. La légende porte la mention en attendant.
- Preuve : recharger le planificateur et relever la carte (compte, date, heure). Statut « programmé » seulement après ce relevé.

**LinkedIn : programmation native.**
- Commencer un post, icône horloge, date et heure, « Suivant », « Programmer ».
- Page : publier en tant que la page (sélecteur d'identité en haut du compositeur).
- Lien d'un post perso : dans le premier commentaire, posé à la parution.
- Mention d'une page : taper « @ » puis vérifier l'entité proposée (une page homonyme existe parfois).
- Preuve : onglet des posts programmés rechargé, ligne relevée.

## Voie 2 : Claude programme dans le navigateur, après accord

Avec une extension qui laisse Claude piloter le navigateur (Claude in Chrome par exemple), Claude peut remplir le compositeur lui-même. Règles :
- Claude ne clique sur « Programmer » qu'après l'accord écrit de l'humain sur la version finale, post par post.
- Un texte de plusieurs lignes tapé touche par touche peut envoyer le formulaire à la première ligne : coller le texte (presse-papiers) plutôt que le taper, puis comparer le champ au fichier.
- L'envoi d'un fichier depuis le navigateur piloté peut être limité en taille (10 Mo constatés en novembre 2026 avec Claude in Chrome) : réencoder une vidéo trop lourde (`ffmpeg -i entree.mp4 -c:v libx264 -crf 19 -maxrate 4.2M -bufsize 8.4M -c:a aac sortie.mp4`).
- **LinkedIn** : son contrat (section 8.2) interdit les extensions qui automatisent l'activité, avec restriction du compte comme sanction possible (`reseaux-2026.md`). Le plus sûr : l'humain programme LinkedIn lui-même (voie 1). Si Claude le fait quand même, à faible volume (2 à 4 posts par semaine), jamais de commentaire, de message ni de réaction automatisés.

## Voie 3 : le service de publication du kit (Instagram et Facebook, bêta)

Dossier `publication-reseaux/` du kit : Worker Cloudflare gratuit (base et médias en Europe) qui publie à l'heure prévue par l'API officielle de Meta, avec alertes Telegram. **Bêta : jamais testé contre l'API Meta réelle au 27/11/2026** ; faire `essai.mjs` avant tout vrai post. Mise en route : son `LISEZ-MOI.md`, à faire par la personne qui détient les accès Meta et Cloudflare. Une fois en ligne :
```
node publication-reseaux/scripts/programmer.mjs --marque ma-marque --reseau instagram --type reel --date "AAAA-MM-JJ HH:MM" --legende legende.txt --media video.mp4 --accord "citation de l'accord, date, heure"
```
Puis `liste.mjs`, `essai.mjs <id>`, `annuler.mjs <id>`, `relancer.mjs <id>`, `sante.mjs`, `mesures.mjs --depuis AAAA-MM-JJ --sortie fichier.md` (relevé du bilan). Une légende par réseau : un post par réseau. LinkedIn reste en voie 1 ou 2.

## Après la programmation

Écrire au calendrier les dates de relevé : parution + 3 jours pour un post en essai ou candidat à la pub, parution + 7 jours pour tous.

## Outils payants possibles (accord de l'humain avant tout essai)

Tarifs lus sur les pages officielles le 27/11/2026, à relire avant tout achat.

| Outil | Ce qu'il apporte | Coût |
|---|---|---|
| Postiz (postiz.com) | programmation par les API officielles, sans navigateur ; LinkedIn, Instagram, Facebook ; code ouvert, auto-hébergeable | 29 $ par mois (5 comptes), 39 $ (10) ; essai gratuit de 7 jours ; auto-hébergé : apps Meta et LinkedIn à faire valider soi-même |
| Metricool (metricool.com) | statistiques, meilleur horaire, programmation | gratuit : 1 marque, 20 posts par mois, sans LinkedIn ; formule Starter à partir de 20 € par mois (mensuel) avec LinkedIn |
| Zernio (zernio.com) | programmation par API, le moins cher par compte | 2 comptes gratuits, puis 6 $ par compte et par mois (du 3e au 10e) |

Si un outil est retenu, seul ce fichier change : les fiches, la chaîne et le contrôle restent les mêmes.
