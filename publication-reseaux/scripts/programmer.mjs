import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { dateParis, parisVersUtc } from '../lib/heure.js';
import { appeler, arreter, lireArguments } from './commun.mjs';

const AIDE = `Usage : node scripts/programmer.mjs --marque ma-marque --reseau instagram --type reel --date "2026-12-01 07:30" --legende legende.txt --media video.mp4 --accord "ok du gérant le 27/11 à 22 h"

  --marque   nom court de la marque, tel qu'écrit dans comptes.json (ma-marque...)
  --reseau   instagram ou facebook
  --type     instagram : reel, image, carrousel, story ; facebook : photo, video, reel
  --date     date et heure de Paris, AAAA-MM-JJ HH:MM, au moins 10 minutes à l'avance
  --legende  fichier texte contenant la légende (facultatif, interdit pour une story)
  --media    fichier jpg, png, mp4 ou mov ; répéter --media pour un carrousel, dans l'ordre voulu
  --accord   l'accord écrit de la personne qui valide, cité mot pour mot avec sa date (obligatoire)`;

const { valeurs } = lireArguments(AIDE, {
  marque: { type: 'string' },
  reseau: { type: 'string' },
  type: { type: 'string' },
  date: { type: 'string' },
  legende: { type: 'string' },
  media: { type: 'string', multiple: true },
  accord: { type: 'string' },
});

const manquants = ['marque', 'reseau', 'type', 'date', 'media'].filter((nom) => !valeurs[nom]);
if (manquants.length) arreter(`Il manque : ${manquants.map((nom) => `--${nom}`).join(', ')}.\n\n${AIDE}`);
if (!valeurs.accord?.trim()) arreter('Il manque --accord : rien n\'est programmé sans l\'accord écrit de la personne qui valide, cité avec sa date.');

let datePrevue;
try {
  datePrevue = parisVersUtc(valeurs.date);
} catch (erreur) {
  arreter(erreur.message);
}
if (Date.parse(datePrevue) - Date.now() < 10 * 60_000) arreter(`${dateParis(datePrevue)} est trop proche : au moins 10 minutes d'avance.`);

const lireFichier = (chemin, encodage) => {
  try {
    return readFileSync(chemin, encodage);
  } catch {
    return arreter(`Fichier ${chemin} introuvable.`);
  }
};
const legende = valeurs.legende ? lireFichier(valeurs.legende, 'utf8').replace(/\s+$/, '') : '';
const fichiers = valeurs.media.map((chemin) => ({ nom: basename(chemin), octets: lireFichier(chemin) }));

const { comptes } = await appeler('GET', '/api/comptes');
const compte = comptes.find((c) => c.marque === valeurs.marque && c.reseau === valeurs.reseau);
if (!compte) arreter(`Compte inconnu : ${valeurs.marque} sur ${valeurs.reseau}. Comptes enregistrés : ${comptes.map((c) => `${c.marque} ${c.reseau}`).join(', ') || 'aucun'}.`);

const medias = [];
for (const { nom, octets } of fichiers) {
  console.log(`Envoi de ${nom} (${(octets.length / 1024 / 1024).toFixed(1)} Mo)...`);
  medias.push((await appeler('POST', `/api/medias?nom=${encodeURIComponent(nom)}`, { octets })).cle);
}

const { post } = await appeler('POST', '/api/posts', {
  json: { marque: valeurs.marque, reseau: valeurs.reseau, type: valeurs.type, legende, medias, date_prevue: datePrevue, accord: valeurs.accord.trim() },
});
console.log(`\nPost programmé : ${post.id}
  ${compte.libelle}, ${post.type}, ${medias.length} média${medias.length > 1 ? 's' : ''}
  Publication prévue le ${dateParis(post.date_prevue)} (heure de Paris)
  Vérifier sans publier : node scripts/essai.mjs ${post.id}
  Annuler : node scripts/annuler.mjs ${post.id}`);
