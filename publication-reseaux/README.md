# Publication réseaux

> [!WARNING]
> **Bêta : jamais testé contre l'API Meta réelle au 27/11/2026. Faire l'essai sans publication (`essai.mjs`) avant tout vrai post.**
> Les 94 tests automatiques passent, mais ils simulent Meta. Le premier passage contre la vraie API peut révéler un écart (liste en fin de fichier, « Points d'API incertains »).

Programme les posts Instagram et Facebook d'une ou plusieurs marques par les API officielles de Meta, sans Meta Business Suite ni navigateur. Un Worker Cloudflare gratuit garde les posts (base D1) et les médias (stockage R2), tous deux en Europe, et publie à l'heure prévue. LinkedIn n'est pas couvert : il se programme à la main dans LinkedIn.

Rien ne part sans un accord écrit : chaque post porte la citation de l'accord de la personne qui valide (vous, votre associé, votre client), et le service refuse de publier un post qui n'en a pas, même si la base a été modifiée à la main.

Il faut être à l'aise avec un terminal. Sinon, gardez la programmation native de Meta Business Suite : le skill `reseaux-sociaux` du kit sait travailler avec.

## Mettre en route (3 étapes)

La mise en route se fait une seule fois, par la personne qui détient les accès à Meta Business Suite (création du jeton) et au compte Cloudflare. Personne d'autre ne doit créer le jeton ni déployer.

1. **Installer.** Node 22.13 ou plus (`node --version`). Créer un compte Cloudflare gratuit, puis connecter wrangler dans un dossier de configuration réservé à ce service : `XDG_CONFIG_HOME=~/.config/publication-reseaux-wrangler npx wrangler@4 login`, et vérifier avec `XDG_CONFIG_HOME=~/.config/publication-reseaux-wrangler npx wrangler@4 whoami`. Puis `cd publication-reseaux && npm test` : tout doit être vert.
2. **Configurer.** Créer le jeton Meta (section « Jeton Meta » plus bas) et un robot Telegram pour les alertes (section « Robot Telegram »), puis deux fichiers dans `~/.config/publication-reseaux/` (jamais dans le dépôt) :
   - `reglages.json` : `{ "META_JETON": "EAA...", "TELEGRAM_JETON": "123456:ABC...", "TELEGRAM_CHAT": "123456789" }`. Les trois sont obligatoires. Ce fichier contient vos clés : le déployeur le rend lisible par vous seul (`chmod 600`, à chaque lancement) ; ne le copiez ni dans le dépôt, ni dans un mail, ni dans une conversation.
   - `comptes.json` : un objet par compte, par exemple
     `[{ "marque": "ma-marque", "reseau": "instagram", "id_meta": "17841...", "libelle": "Ma marque Instagram" }, { "marque": "ma-marque", "reseau": "facebook", "id_meta": "1029...", "libelle": "Ma marque Facebook" }]`.
     `marque` : minuscules, chiffres et tirets. `id_meta` vaut l'identifiant Instagram (ig_user_id) ou celui de la page Facebook. Pour les trouver : ouvrir https://developers.facebook.com/tools/explorer, coller le jeton, demander `me/accounts?fields=id,name,instagram_business_account{id,username}`. Champ facultatif `"plafond_jour": 3` pour changer le plafond d'un compte (2 par défaut).
3. **Lancer.** `node scripts/deployer.mjs`, puis `node scripts/sante.mjs`. Avant le premier vrai post de chaque compte, programmer un post de test à une date lointaine, lancer `node scripts/essai.mjs <id>` (tout le chemin chez Meta sauf la publication), puis **annuler ce post** avec `node scripts/annuler.mjs <id>` : sinon il partira à sa date.

Le déployeur crée la base et le stockage en juridiction UE s'ils manquent, écrit leurs identifiants et l'adresse du service dans `wrangler.local.toml` (copie de `wrangler.toml` remplie pour votre compte, ignorée par git : `wrangler.toml` reste un modèle et ne change pas), applique `schema.sql`, déploie le Worker et ses crons, envoie les secrets (`JETON_ADMIN`, `META_JETON`, `TELEGRAM_JETON`, `TELEGRAM_CHAT`), enregistre les comptes, et range l'adresse du service et le jeton admin dans `~/.config/publication-reseaux/`. Le relancer après chaque modification du code ou de `comptes.json`.

## Robot Telegram

1. Dans Telegram, écrire à `@BotFather`, envoyer `/newbot`, choisir un nom. Il répond avec le jeton du robot (`TELEGRAM_JETON`).
2. Écrire un message quelconque à votre nouveau robot.
3. Ouvrir `https://api.telegram.org/bot<TELEGRAM_JETON>/getUpdates` dans un navigateur : le nombre après `"chat":{"id":` est `TELEGRAM_CHAT`.

Ce robot ne sert qu'aux alertes du service. Ne le partagez pas.

## Au quotidien

```
node scripts/programmer.mjs --marque ma-marque --reseau instagram --type reel --date "2026-12-01 07:30" --legende legende.txt --media video.mp4 --accord "ok du gérant le 27/11 à 22 h"
node scripts/liste.mjs --statut programme
node scripts/essai.mjs <id>
node scripts/annuler.mjs <id>
node scripts/relancer.mjs <id> --date "2026-12-02 07:30"
node scripts/sante.mjs
node scripts/mesures.mjs --depuis 2026-11-01 --sortie bilan.md
```

Chaque script répond à `--help`. La date se tape en heure de Paris, le script la convertit (changements d'heure compris) et répond avec le jour de la semaine : « mardi 01/12/2026 à 7 h 30 ». Une heure qui n'existe pas (02:30 le dernier dimanche de mars) ou qui existe deux fois (02:30 le dernier dimanche d'octobre) est refusée. L'identifiant d'un post fait 12 lettres minuscules ou chiffres.

Types possibles : Instagram `reel` (une vidéo), `image` (un JPEG), `carrousel` (2 à 10 JPEG ou vidéos, `--media` répété dans l'ordre), `story` (un JPEG ou une vidéo, sans légende) ; Facebook `photo` (JPEG ou PNG de 4 Mo au plus), `video`, `reel`. Fichiers acceptés : jpeg, png, mp4, mov ; 8 Mo par image, 95 Mo par vidéo.

Une légende par réseau : pour un même contenu sur Instagram et Facebook, programmer deux posts, chacun avec sa légende.

## En cas d'échec

1. **Lire l'alerte Telegram** « Publication réseaux : post <id> ... en échec : <raison> ». Elle arrive une fois par post. Une alerte « en retard » signale un post dû depuis plus de 30 minutes (Meta encore en traitement, quota atteint ou essais en attente) ; une alerte « le passage ... a planté » signale une panne du service lui-même (au plus une par heure).
2. **`node scripts/sante.mjs`** : retard du plus ancien post dû, dernière publication réussie, échecs de la semaine. `node scripts/liste.mjs --statut echec` donne la raison de chaque échec.
3. **Si la raison parle d'un envoi à Facebook « resté sans réponse claire »** : Meta a peut-être publié quand même. Ouvrir la page Facebook. Si le post y est, ne rien relancer. S'il n'y est pas : `node scripts/relancer.mjs <id> --date "AAAA-MM-JJ HH:MM" --j-ai-verifie-la-page`.
4. **Dans les autres cas**, corriger la cause (jeton expiré, fichier refusé par Meta, permission manquante) puis `node scripts/relancer.mjs <id> --date "AAAA-MM-JJ HH:MM"` (au moins 10 minutes à l'avance). Les médias d'un post en échec restent 7 jours ; au-delà, reprogrammer avec `programmer.mjs`.

**Sonde externe (facultative, gratuite).** Si le Worker ou ses crons s'arrêtent, aucune alerte Telegram ne part. L'adresse publique `https://<service>/sante` répond `ok` (200), ou `retard` (503) dès qu'un post a plus de 30 minutes de retard, sans aucun autre détail et sans jeton. Marche à suivre : créer un compte gratuit sur un service de surveillance d'URL (UptimeRobot par exemple), ajouter une sonde HTTP sur cette adresse toutes les 5 minutes, alerte par mail à votre adresse quand la réponse n'est pas 200. Ne pas utiliser `/api/sante` pour cela : il faudrait confier le jeton admin, qui permet de programmer des posts, à un service tiers.

## Ce que fait le service

- **Toutes les 5 minutes**, il prend les posts dus et les fait avancer, autant que le permet la limite de Cloudflare (voir « Limites »). Chaque post est verrouillé pendant son traitement : deux passages qui se chevauchent ne le traitent pas deux fois. Instagram : création du ou des conteneurs (les enfants d'un carrousel d'abord, le parent ensuite), lecture de leur statut ; une vidéo encore `IN_PROGRESS` reste `en_cours` et repart au passage suivant ; à `FINISHED`, lecture du quota `content_publishing_limit`, puis `media_publish` et lecture du permalien. Facebook : photo par `/photos`, vidéo par `/videos` (`file_url`), reel par `/video_reels` (début, envoi par `file_url`, contrôle de l'envoi, fin en `PUBLISHED`).
- **En cas d'erreur**, 4 essais en tout : le deuxième 5 minutes après le premier, le troisième 15 minutes après, le quatrième 60 minutes après. Une panne de Meta d'une heure ne fait donc rien perdre. Après le quatrième, statut `echec` et alerte Telegram. Un conteneur refusé par Meta (`ERROR`, `EXPIRED`) est recréé à l'essai suivant. Quota Instagram atteint : le post attend sans consommer d'essai.
- **Jamais deux publications** : si `media_publish` reste sans réponse, le passage suivant lit le conteneur ; s'il est `PUBLISHED`, le service retrouve le post publié (identifiant et permalien) sans republier. Pour une photo ou une vidéo de page Facebook, l'envoi est noté avant d'être fait ; s'il reste sans réponse claire, ou si Meta répond par une erreur qu'il donne pour passagère, le post passe en échec avec « vérifiez la page Facebook » au lieu d'être renvoyé. Seul un refus net (paramètre invalide, trop d'appels, permission) autorise un nouvel envoi. Un reel Facebook déjà publié chez Meta n'est pas finalisé une seconde fois.
- **Retard** : un post dû depuis plus de 30 minutes déclenche un message Telegram. Au plus un message de retard et un message d'échec par post.
- **Plantage d'un passage** : alerte Telegram, une par heure au plus.
- **Le lundi de 6 h à 7 h 50 UTC**, toutes les 10 minutes, il relève les statistiques des posts publiés depuis 28 jours (un relevé par post et par lundi, une quarantaine par passage) et efface les médias déposés depuis plus de 24 h qui ne servent plus à rien.
- **Médias** : Meta va chercher chaque fichier à l'adresse `https://<service>/m/<clé>`. La clé est aléatoire (256 bits) et le fichier n'est servi que tant que son post est `programme` ou `en_cours`. Après publication ou annulation, il est effacé de R2 (sauf s'il sert encore à un autre post en attente) ; après un échec, il reste 7 jours pour permettre `relancer.mjs`.
- **Ce que le service ne fait pas** : aucune route ne lit ni n'envoie de message privé, de commentaire ou de réaction, et les permissions correspondantes ne sont pas demandées.

API (jeton porteur `JETON_ADMIN`, comparaison à temps constant) : `POST /api/medias?nom=fichier.mp4`, `POST /api/posts`, `GET /api/posts?statut=` (les 500 plus récents), `POST /api/posts/:id/annuler`, `POST /api/posts/:id/essai`, `POST /api/posts/:id/relancer`, `GET /api/sante`, `GET /api/mesures?depuis=AAAA-MM-JJ`, `GET` et `PUT /api/comptes` (utilisés par les scripts et le déployeur). Sans jeton : `GET /sante` (sonde), `GET /m/<clé>` (médias), `GET /robots.txt`.

## Jeton Meta : permissions et jeton qui n'expire pas

Prérequis : un compte Instagram professionnel relié à une page Facebook, et un portefeuille Meta Business (Meta Business Suite) qui possède les deux.

Permissions à cocher, et seulement celles-ci :

| Permission | Sert à |
| --- | --- |
| `instagram_basic` | lire le compte Instagram, le statut des conteneurs, le permalien |
| `instagram_content_publish` | créer les conteneurs et publier |
| `instagram_manage_insights` | statistiques Instagram du lundi |
| `pages_show_list` | obtenir le jeton de la page (`me/accounts`) |
| `pages_read_engagement` | exigée par Meta pour publier sur Instagram via une page et pour les photos et vidéos de page |
| `pages_manage_posts` | publier photo, vidéo et reel sur la page |
| `read_insights` | statistiques Facebook du lundi |

À n'ajouter que si `essai.mjs` renvoie une erreur de permission : `ads_read` (la doc Instagram l'exige quand le rôle sur la page passe par le Business Manager) et `publish_video` (citée par le guide des publications de page pour la vidéo, absente de la référence `/videos`). Jamais : `instagram_manage_comments`, `instagram_manage_messages`, `pages_messaging`, `pages_manage_engagement`, `pages_read_user_engagement`.

Jeton d'utilisateur système qui n'expire pas (Paramètres de l'entreprise de Meta Business Suite) :
1. L'app Meta (type Entreprise, avec les cas d'usage Instagram et Pages) appartient au même portefeuille business que la page et le compte Instagram.
2. Utilisateurs > Utilisateurs système > Ajouter, rôle Employé.
3. « Attribuer des éléments » : la page (création de contenu et statistiques) et le compte Instagram (contenu et statistiques), pour chaque marque.
4. « Générer un nouveau token » : choisir l'app, expiration **Jamais**, cocher les permissions du tableau.
5. Coller le jeton dans `reglages.json`, relancer `node scripts/deployer.mjs`.

Les libellés des écrans ci-dessus n'ont pas été confrontés à l'interface du jour : la doc lue ne décrit que l'appel d'API (`POST /<id utilisateur système>/access_tokens`), qui donne un jeton sans expiration tant qu'on ne passe pas `set_token_expires_in_60_days=true`. Le jeton de page n'est pas stocké : le service le redemande à `me/accounts` à chaque passage.

Ce jeton permet de publier au nom de vos pages : il reste dans `~/.config/publication-reseaux/` et dans les secrets Cloudflare, jamais dans un dépôt, un mail ou une conversation.

## Limites et choix

- **Gratuité Cloudflare** : une exécution a droit à 50 sous-requêtes, et les requêtes à D1 et R2 comptent autant que les appels à Meta et Telegram (D1 plafonne aussi à 50 requêtes par exécution ; un `batch` compte pour une). Avant chaque post, le service estime ce qu'il va coûter et s'arrête proprement s'il risque de dépasser, en gardant de quoi envoyer les alertes ; les posts restants partent au passage suivant, 5 minutes plus tard. En pratique : 2 à 3 posts par passage, un seul pour un carrousel de 10 médias, d'où la limite de 10 médias par carrousel. Le relevé du lundi s'arrête de même (une quarantaine de posts par passage, 12 passages le lundi matin). 5 crons par compte Cloudflare : ce service en prend 2, vérifier qu'aucun autre Worker du compte n'en utilise plus de 3. Requêtes limitées à 100 Mo, d'où 95 Mo par vidéo. R2 gratuit jusqu'à 10 Go, d'où l'effacement des médias après usage.
- **Plafond quotidien** : 2 posts par jour de Paris et par compte, stories comprises, Instagram comme Facebook. Modifiable compte par compte (`plafond_jour`, de 1 à 20). `relancer.mjs` le vérifie aussi.
- **Stories** : pas de statistiques le lundi, Meta ne les garde que 24 h.
- **Vidéo de page Facebook** (`video`) : Meta la met en ligne seule une fois traitée. L'annuler pendant ce traitement l'arrête dans le service, pas chez Meta.
- **Reel de page Facebook** : marqué `publie` dès que Meta accepte la fin d'envoi. Si le traitement échoue ensuite chez Meta, le service ne le voit pas : ouvrir le permalien du premier reel.
- **Relance** : `relancer.mjs` garde l'accord d'origine (citation et date) ; seule la date de publication change, et la relance est notée au journal.
- **Étiquette IA** : l'API ne la pose pas. Une vidéo ou une voix générée par IA porte la mention en fin de légende ; l'étiquette se pose ensuite dans l'appli Instagram.

## API Meta : version et doc lue

Version utilisée : **Graph API v27.0** (sortie le 04/11/2026, la plus récente au 27/11/2026), constante `VERSION_GRAPH` dans `lib/meta.js`. Hôte `graph.facebook.com` (connexion par Facebook Login et utilisateur système), envoi des reels de page par `rupload.facebook.com`.

Pages lues le 27/11/2026 :
- https://developers.facebook.com/docs/graph-api/changelog
- https://developers.facebook.com/docs/instagram-platform/content-publishing
- https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media
- https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media_publish
- https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-container
- https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/content_publishing_limit
- https://developers.facebook.com/docs/instagram-platform/reference/instagram-media
- https://developers.facebook.com/docs/instagram-platform/reference/instagram-media/insights
- https://developers.facebook.com/docs/pages-api/posts
- https://developers.facebook.com/docs/pages-api/getting-started
- https://developers.facebook.com/docs/graph-api/reference/page/photos
- https://developers.facebook.com/docs/graph-api/reference/page/videos
- https://developers.facebook.com/docs/video-api/guides/reels-publishing
- https://developers.facebook.com/docs/graph-api/reference/v27.0/insights
- https://developers.facebook.com/docs/graph-api/reference/video/video_insights
- https://developers.facebook.com/docs/facebook-login/guides/access-tokens
- https://developers.facebook.com/docs/marketing-api/system-users/overview
- https://developers.facebook.com/docs/marketing-api/system-users/install-apps-and-generate-tokens
- Cloudflare : https://developers.cloudflare.com/workers/configuration/cron-triggers/ , https://developers.cloudflare.com/d1/configuration/data-location/ , https://developers.cloudflare.com/workers/platform/limits/ , https://developers.cloudflare.com/d1/platform/limits/

## Points d'API incertains (à lever avec `essai.mjs` et le premier vrai post)

1. **Quota Instagram** : la page « Content Publishing » annonce 100 posts par 24 h en tête et 50 plus bas ; `content_publishing_limit` et `media_publish` disent 50. Le service ne code aucun chiffre : il lit `quota_total` renvoyé par Meta.
2. **Vidéo dans un carrousel** : le code envoie `media_type=VIDEO` avec `is_carousel_item=true`. Cette valeur n'apparaît que dans un exemple d'envoi par morceaux, pas dans la table des paramètres. Si l'essai d'un carrousel avec vidéo échoue, retirer `media_type` dans `parametresEnfant` (`lib/publication.js`).
3. **Taille des carrousels** : la doc dit 20 éléments ; le service s'arrête à 10 pour tenir dans les 50 sous-requêtes.
4. **Jeton d'utilisateur système et Instagram** : la doc décrit trois chemins (Unified Login avec un jeton « Business Integration System User », Instagram Login, Facebook Login). Le service utilise un jeton d'utilisateur système du Business Manager comme jeton utilisateur sur `graph.facebook.com`. Usage courant, mais non décrit tel quel dans les pages lues.
5. **`ads_read` / `ads_management`** : requis selon la doc si le rôle sur la page vient du Business Manager, ce qui est le cas d'un utilisateur système. Une page dit « et », une autre « ou ». Pas demandé d'office.
6. **Jeton de page** : obtenu par `me/accounts`, documenté pour un jeton utilisateur ; rien sur l'utilisateur système.
7. **Statut d'envoi d'une vidéo de page** : la doc « Video Reels » se contredit. Ses exemples JSON écrivent `"status": "complete"`, sa table des valeurs écrit `completed`. Le service accepte les deux. Son exemple « envoi interrompu » montre aussi `video_status: processing` avec un envoi encore `in_progress` : `processing` ne prouve donc pas que l'envoi est fini, le service se fie à `uploading_phase`. Pour `/videos`, la doc ne dit pas si ce statut expose `uploading_phase` ; à défaut, le service attend `video_status` `upload_complete` ou `ready`.
8. **Fin d'un reel de page** : le texte de l'étape 3 parle de `upload_phase=complete`, la liste des valeurs et les exemples disent `finish`. Le service envoie `finish`.
9. **Reprise d'une publication Instagram restée sans réponse** : le conteneur ne donne pas l'identifiant du média publié. Le service le retrouve parmi les 10 derniers médias du compte (`/media`, ou `/stories` pour une story) par la légende et l'heure. Si deux posts ont la même légende à quelques minutes d'écart, il peut se tromper de permalien (jamais de seconde publication).
10. **Permaliens Facebook** : photo, `https://www.facebook.com/<post_id>` comme l'indique la doc. Vidéo et reel : champ `permalink_url`, absent des pages lues ; s'il revient en chemin relatif, le service le préfixe par `https://www.facebook.com`.
11. **Statistiques Facebook** : `video_insights` (reels et vidéos) exige `pages_manage_engagement` selon sa page, permission écartée exprès : ces relevés risquent de revenir en erreur (visible dans la colonne « Relevé » de `mesures.mjs`). Photo : `post_media_view`, `post_total_media_view_unique`, `post_reactions_by_type_total` ; la doc prévient que des métriques de page sont retirées depuis le 15/06/2026 sans dire lesquelles.
12. **Statistiques Instagram** : `views` et `total_interactions` sont marquées « en développement », `follows` n'existe pas pour les reels, les données peuvent avoir 48 h de retard.
13. **Récupération des médias par Meta** : l'adresse `*.workers.dev` doit être joignable par les robots de Meta (le reel de page exige que `facebookexternalhit/1.1` soit autorisé par `robots.txt`, ce que le service fait). Si Meta refuse ce domaine, brancher un sous-domaine d'un domaine à soi.
14. **Erreurs passagères de Meta** : la page « Handling Errors » donne les codes 1 et 2 pour une panne (« wait and retry ») et 341 pour une panne ou une limite ; la page des erreurs Instagram donne -1 (erreur serveur) et -2 (délai) ; la doc Marketing API signale le champ `is_transient: true`. Aucune page ne dit si Meta a pu publier avant de répondre ainsi. Le service traite ces cas, et toute réponse HTTP 5xx, comme un envoi incertain. Les codes 4 et 17 (trop d'appels) restent des refus nets : la doc les range dans le freinage (« throttling »), pas dans les pannes.
