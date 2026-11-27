import { appeler, arreter, lireArguments } from './commun.mjs';

const AIDE = `Usage : node scripts/annuler.mjs <id du post>

Annule un post programmé (ou en cours de traitement chez Meta). L'id s'affiche à la programmation et dans liste.mjs.`;

const { positions } = lireArguments(AIDE);
if (positions.length !== 1) arreter(AIDE);
await appeler('POST', `/api/posts/${encodeURIComponent(positions[0])}/annuler`);
console.log(`Post ${positions[0]} annulé : il ne sera pas publié.`);
