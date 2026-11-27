import { writeFileSync } from 'node:fs';
import { dateParis } from '../lib/heure.js';
import { appeler, arreter, lireArguments } from './commun.mjs';

const AIDE = `Usage : node scripts/mesures.mjs --depuis 2026-11-01 --sortie bilan.md

Écrit un tableau markdown des posts publiés depuis la date, une ligne par post, avec le dernier relevé de statistiques (relevé chaque lundi matin).`;

const COLONNES = [['vues', 'Vues'], ['couverture', 'Couverture'], ['jaime', "J'aime"], ['commentaires', 'Commentaires'], ['partages', 'Partages'], ['enregistrements', 'Enregistrements'], ['abonnes', 'Abonnés']];

const { valeurs } = lireArguments(AIDE, { depuis: { type: 'string' }, sortie: { type: 'string' } });
if (!/^\d{4}-\d{2}-\d{2}$/.test(valeurs.depuis ?? '')) arreter(`--depuis attendu au format AAAA-MM-JJ.\n\n${AIDE}`);
if (!valeurs.sortie) arreter(`Il manque --sortie.\n\n${AIDE}`);

const nombre = (valeur) => (typeof valeur === 'number' ? valeur.toLocaleString('fr-FR').replace(/\s/g, ' ') : '-');
const cellule = (texte) => String(texte).replace(/\s+/g, ' ').replaceAll('|', '\\|').trim();

const { mesures } = await appeler('GET', `/api/mesures?depuis=${valeurs.depuis}`);
const lignes = mesures.map((m) => {
  const chiffres = m.chiffres ?? {};
  const legende = [...cellule(m.legende)].slice(0, 60).join('');
  const releve = m.releve_le ? dateParis(m.releve_le) : chiffres.erreur ? '' : 'pas encore relevé';
  return `| ${dateParis(m.publie_le)} | ${m.marque} | ${m.reseau} | ${m.type} | ${legende} | ${COLONNES.map(([cle]) => nombre(chiffres[cle])).join(' | ')} | ${chiffres.erreur ? cellule(`erreur : ${chiffres.erreur}`) : releve} | ${m.permalien ? `[lien](${m.permalien})` : '-'} |`;
});
const tableau = [
  `# Statistiques des posts publiés depuis le ${valeurs.depuis}`,
  '',
  `| Publié le (Paris) | Marque | Réseau | Type | Légende | ${COLONNES.map(([, titre]) => titre).join(' | ')} | Relevé | Lien |`,
  `|${' --- |'.repeat(COLONNES.length + 7)}`,
  ...lignes,
  '',
].join('\n');
writeFileSync(valeurs.sortie, tableau);
console.log(`${mesures.length} post${mesures.length > 1 ? 's' : ''} écrit${mesures.length > 1 ? 's' : ''} dans ${valeurs.sortie}.`);
