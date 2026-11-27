import { alerter } from './alerte.js';

export const LIMITE_SOUS_REQUETES = 50;
const HEURE = 3_600_000;

export class BudgetEpuise extends Error {}

export const avecBudget = (env, limite = LIMITE_SOUS_REQUETES) => {
  if (env.budget) return env;
  const budget = {
    utilises: 0,
    reste: () => limite - budget.utilises,
    depenser: () => {
      if (budget.utilises >= limite) throw new BudgetEpuise(`Plus de ${limite} sous-requêtes dans cette exécution.`);
      budget.utilises += 1;
    },
  };
  const compte = (appel) => async (...args) => {
    budget.depenser();
    return appel(...args);
  };
  const requete = (brute) => ({
    brute,
    bind: (...valeurs) => requete(brute.bind(...valeurs)),
    first: compte((...a) => brute.first(...a)),
    all: compte(() => brute.all()),
    run: compte(() => brute.run()),
  });
  return {
    ...env,
    budget,
    DB: { prepare: (sql) => requete(env.DB.prepare(sql)), batch: compte((requetes) => env.DB.batch(requetes.map((r) => r.brute))) },
    MEDIAS: Object.fromEntries(['get', 'put', 'head', 'delete', 'list'].map((methode) => [methode, compte((...a) => env.MEDIAS[methode](...a))])),
  };
};

const dejaAlerteCetteHeure = async (env, instant) => {
  try {
    const { d } = await env.DB.prepare("SELECT max(horodatage) AS d FROM journal WHERE evenement = 'alerte_plantage'").first();
    return d !== null && instant - Date.parse(d) < HEURE;
  } catch {
    return instant.getUTCMinutes() >= 5;
  }
};

export const surveiller = async (env, instant, nom, travail) => {
  try {
    return await travail();
  } catch (erreur) {
    console.error(erreur);
    const texte = `le passage ${nom} a planté : ${erreur.message}. Les posts dus attendent le passage suivant ; état : node scripts/sante.mjs.`;
    if (!(await dejaAlerteCetteHeure(env, instant)) && (await alerter(env, texte))) {
      await env.DB.prepare("INSERT INTO journal (horodatage, evenement, detail) VALUES (?, 'alerte_plantage', ?)").bind(instant.toISOString(), JSON.stringify({ passage: nom, erreur: erreur.message })).run().catch(() => {});
    }
    throw erreur;
  }
};
