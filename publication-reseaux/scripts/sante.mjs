import { dateParis } from '../lib/heure.js';
import { appeler, lireArguments } from './commun.mjs';

const AIDE = `Usage : node scripts/sante.mjs

État du service : posts programmés, retard, dernière publication réussie, échecs des 7 derniers jours.`;

lireArguments(AIDE);
const sante = await appeler('GET', '/api/sante');
const retard = sante.retard_minutes === null ? 'aucun' : `${sante.retard_minutes} minutes pour le plus ancien post dû${sante.retard_minutes < 10 ? ' (normal : le service passe toutes les 5 minutes)' : ' : regardez node scripts/liste.mjs --statut en_cours'}`;
console.log(`Service joint le ${dateParis(sante.maintenant)}
  Posts programmés : ${sante.programmes}
  Retard : ${retard}
  Dernière publication réussie : ${sante.derniere_publication ? dateParis(sante.derniere_publication) : 'aucune'}
  Échecs sur 7 jours : ${sante.echecs_7_jours}${sante.echecs_7_jours ? ' (détail : node scripts/liste.mjs --statut echec ; relance : node scripts/relancer.mjs <id> --date "AAAA-MM-JJ HH:MM")' : ''}`);
