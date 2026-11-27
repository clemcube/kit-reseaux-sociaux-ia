import { appeler, arreter, lireArguments } from './commun.mjs';

const AIDE = `Usage : node scripts/essai.mjs <id du post>

Fait tout le chemin sauf la publication : Instagram crée le conteneur et dit s'il l'accepte ; Facebook vérifie le jeton et la page. Rien n'est publié, le post garde son statut.`;

const { positions } = lireArguments(AIDE);
if (positions.length !== 1) arreter(AIDE);
const resultat = await appeler('POST', `/api/posts/${encodeURIComponent(positions[0])}/essai`);
if (!resultat.ok) arreter(`Essai en échec pour ${positions[0]} (rien n'a été publié) : ${resultat.erreur}`);
console.log(`Essai réussi pour ${positions[0]} : rien n'a été publié.`);
if (resultat.reseau === 'instagram') {
  console.log(`  Compte Instagram : @${resultat.compte}\n  Quota Meta : ${resultat.quota.utilise} publication(s) sur ${resultat.quota.total} en 24 h`);
  for (const { id, statut } of resultat.conteneurs) console.log(`  Conteneur ${id} : ${statut}${statut === 'IN_PROGRESS' ? ' (vidéo en traitement chez Meta, normal)' : ''}`);
} else {
  console.log(`  Page Facebook : ${resultat.page}, jeton de page obtenu.`);
}
