# Ce que les algorithmes récompensent (relevé du 27/11/2026)

[lu] = page source ouverte et lue. [relais] = vu par un relais ou un résultat de recherche, à confirmer avant d'en faire une règle. À refaire après le 27/02/2027 : un chiffre de plus de 90 jours se revérifie avant d'être cité.

## Instagram

- Trois signaux nommés par Adam Mosseri : temps de visionnage, j'aime par portée, envois en message par portée. Les j'aime pèsent un peu plus vers les abonnés, les envois vers les non-abonnés. [lu : Buffer, 23/10/2026, buffer.com/resources/instagram-algorithms]
- Originalité : depuis le 30/04/2026, un compte qui publie surtout du contenu non original n'est plus recommandé aux non-abonnés, photos et carrousels compris ; un filigrane, une bordure ou un crédit ne rendent pas un contenu original. [lu : creators.instagram.com/blog/rewarding-original-creators-on-instagram, 30/04/2026]
- Hashtags : 5 au plus par post depuis le 18/12/2025 ; ils n'aident pas la portée, les mots-clés vont dans la légende et le profil. [relais : Business Today 19/12/2025 ; Mosseri via Buffer]
- Carrousels : 36 % de portée en moins que les reels, 12 % d'engagement en plus. [lu : Buffer 23/10/2026]
- Durée des reels : 90 à 179 s font +7,4 % de portée sur la moyenne du compte, 30 à 59 s +2,7 %, au-delà de 180 s -49,3 % (Buffer, 2,7 M de reels) ; Socialinsider donne 45 à 60 s. Les études divergent : mesurer sur le compte. [relais : Buffer 12/11/2026]
- Trial reels (essais) : montrés d'abord aux non-abonnés, comptes publics de 1 000 abonnés et plus ; ils touchent presque toujours moins que les reels normaux. [relais : Meta 10/12/2024]
- Régularité : les comptes réguliers ont près de 5 fois plus d'engagement par post que les occasionnels. [lu : Buffer 23/10/2026]

## Facebook (page)

- Taux de portée par page : 1,25 % (août 2026) ; 4,35 % pour les pages de 1 à 5 000 abonnés. [lu : Socialinsider 03/09/2026, chiffres internes contradictoires, ordre de grandeur]
- Par format : images 1,20 %, albums 1,15 %, statuts 0,80 %, reels 0,55 %, liens 0,20 %. [lu : Socialinsider]
- Republier son propre reel Instagram : non visé par les règles d'originalité de Facebook, effet non mesuré. [relais : about.fb.com 03/2026]

## LinkedIn

- Classement par modèles génératifs ; LinkedIn vise les groupes d'engagement, l'automatisation des commentaires, les outils tiers non autorisés, les posts répétitifs et l'appât à engagement. [lu : news.linkedin.com/2026/ImprovingTheFeed, 12/03/2026]
- Profil contre page : impressions par post proches ; engagement 2,60 % pour les profils, 1,60 % pour les pages. [lu : Metricool 16/04/2026, 673 658 posts]
- Formats : le carrousel (document) mène en impressions (1 451 par post contre 606 pour la vidéo) ; multi-images 3,71 % d'engagement. Une question dans le post : +77 % de commentaires. [lu : Metricool 16/04/2026]
- Liens : sur une page, +51 % d'impressions ; sur un profil perso, -27 % d'impressions et -20 % d'interactions. [lu : Metricool 16/04/2026]
- Moitié des impressions dans les 48 premières heures ; la première heure et les commentaires pèsent le plus. [lu : Metricool 26/03 et 16/04/2026]
- Enregistrements et commentaires comptent plus que les j'aime ; un post vit 2 à 3 semaines. [lu : Hootsuite 14/07/2026]
- Automatisation : le contrat (section 8.2) interdit logiciels, robots et extensions qui automatisent l'activité ; sanction possible : restriction du compte. [lu : linkedin.com/help/linkedin/answer/a1341387]

## API officielles

- Instagram : compte professionnel ; image, vidéo, reels, stories, carrousels jusqu'à 20 éléments ; quota lu par `content_publishing_limit` (50 publications par 24 h glissantes selon la référence). [relais : developers.facebook.com, doc contradictoire 50 ou 100]
- Facebook Pages : `scheduled_publish_time` entre 10 minutes et 30 jours. [lu : developers.facebook.com/docs/pages-api/posts]
- LinkedIn : profil perso par `w_member_social` ; page par l'API Community Management, avec validation de l'application. Pas de carrousel organique par API : document PDF ou multi-images. [lu : learn.microsoft.com, version 2026-11]
- Aucun MCP officiel Meta ou LinkedIn pour la publication organique au 27/11/2026. [lu : developers.facebook.com/documentation/mcp]
