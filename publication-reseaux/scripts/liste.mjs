import { dateParis } from '../lib/heure.js';
import { appeler, lireArguments } from './commun.mjs';

const AIDE = `Usage : node scripts/liste.mjs [--statut programme]

Liste les 500 posts les plus récents (tous, ou un seul statut : programme, en_cours, publie, echec, annule), du plus ancien au plus récent, heures de Paris.`;

const { valeurs } = lireArguments(AIDE, { statut: { type: 'string' } });
const { posts } = await appeler('GET', `/api/posts${valeurs.statut ? `?statut=${encodeURIComponent(valeurs.statut)}` : ''}`);
if (!posts.length) console.log(`Aucun post${valeurs.statut ? ` au statut ${valeurs.statut}` : ''}.`);
for (const post of [...posts].reverse()) {
  const debut = post.legende.replace(/\s+/g, ' ').slice(0, 50);
  console.log(`${post.id}  ${dateParis(post.date_prevue)}  ${post.marque} ${post.reseau} ${post.type}  ${post.statut}${debut ? `  « ${debut} »` : ''}`);
  if (post.erreur) console.log(`    dernière erreur (${post.tentatives} tentative${post.tentatives > 1 ? 's' : ''}) : ${post.erreur}`);
  if (post.permalien) console.log(`    ${post.permalien}`);
}
