import { dateParis, parisVersUtc } from '../lib/heure.js';
import { appeler, arreter, lireArguments } from './commun.mjs';

const AIDE = `Usage : node scripts/relancer.mjs <id du post> --date "2026-12-01 07:30" [--j-ai-verifie-la-page]

Remet un post en échec au statut programmé, à la nouvelle date (heure de Paris, au moins 10 minutes à l'avance).
Les médias restent disponibles 7 jours après l'échec ; au-delà, reprogrammer avec programmer.mjs.
Si l'envoi à Facebook est resté sans réponse claire, Meta a peut-être publié : ouvrez d'abord la page Facebook,
et n'ajoutez --j-ai-verifie-la-page que si le post n'y est pas.`;

const { valeurs, positions } = lireArguments(AIDE, { date: { type: 'string' }, 'j-ai-verifie-la-page': { type: 'boolean' } });
if (positions.length !== 1) arreter(AIDE);
if (!valeurs.date) arreter(`Il manque --date.\n\n${AIDE}`);
let date;
try {
  date = parisVersUtc(valeurs.date);
} catch (erreur) {
  arreter(erreur.message);
}
const { date_prevue: prevue } = await appeler('POST', `/api/posts/${encodeURIComponent(positions[0])}/relancer`, {
  json: { date_prevue: date, page_verifiee: valeurs['j-ai-verifie-la-page'] === true },
});
console.log(`Post ${positions[0]} relancé : publication prévue le ${dateParis(prevue)} (heure de Paris).`);
