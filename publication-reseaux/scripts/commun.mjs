import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

export const dossierConfig = process.env.PUBLICATION_RESEAUX_CONFIG ?? join(homedir(), '.config/publication-reseaux');

export const arreter = (message) => {
  console.error(message);
  process.exit(1);
};

export const lireArguments = (aide, options = {}) => {
  let lus;
  try {
    lus = parseArgs({ options: { ...options, help: { type: 'boolean', short: 'h' } }, allowPositionals: true });
  } catch (erreur) {
    arreter(`${erreur.message}\n\n${aide}`);
  }
  if (lus.values.help) {
    console.log(aide);
    process.exit(0);
  }
  return { valeurs: lus.values, positions: lus.positionals };
};

const reglage = (nom) => {
  const chemin = join(dossierConfig, nom);
  try {
    return readFileSync(chemin, 'utf8').trim();
  } catch {
    return arreter(`Fichier ${chemin} introuvable : lancez d'abord node scripts/deployer.mjs (LISEZ-MOI, étape 2).`);
  }
};

export const appeler = async (methode, chemin, { json, octets } = {}) => {
  const adresse = reglage('adresse');
  const headers = { Authorization: `Bearer ${reglage('jeton-admin')}` };
  if (json) headers['Content-Type'] = 'application/json';
  let reponse;
  try {
    reponse = await fetch(`${adresse}${chemin}`, { method: methode, headers, body: json ? JSON.stringify(json) : octets });
  } catch (erreur) {
    return arreter(`Service injoignable à ${adresse} : ${erreur.cause?.code ?? erreur.message}. Vérifiez la connexion internet.`);
  }
  const donnees = await reponse.json().catch(() => ({}));
  if (!reponse.ok) arreter(`Refusé (${reponse.status}) : ${donnees.erreur ?? 'réponse illisible du service.'}`);
  return donnees;
};
