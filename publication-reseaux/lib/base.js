export const STATUTS = ['programme', 'en_cours', 'publie', 'echec', 'annule'];
const JOUR = 86_400_000;
const GARDE_APRES_ECHEC = 7 * JOUR;

export const journaliser = (env, evenement, detail = {}, postId = null) =>
  env.DB.prepare('INSERT INTO journal (horodatage, evenement, post_id, detail) VALUES (?, ?, ?, ?)').bind(new Date().toISOString(), evenement, postId, JSON.stringify(detail)).run();

export const lirePost = (ligne) => ligne && { ...ligne, medias: JSON.parse(ligne.medias), id_conteneurs: ligne.id_conteneurs && JSON.parse(ligne.id_conteneurs) };

export const accordValide = (accord) => typeof accord === 'string' && accord.trim().length > 0;

export class Refus extends Error {
  constructor(message, statut = 400) {
    super(message);
    this.statut = statut;
  }
}

export const mediaEnAttente = (env, cle) =>
  env.DB.prepare("SELECT 1 FROM posts WHERE statut IN ('programme', 'en_cours') AND EXISTS (SELECT 1 FROM json_each(posts.medias) WHERE value = ?)").bind(cle).first();

const clesGardees = async (env, instant, cles) => {
  const { results } = await env.DB.prepare(`SELECT DISTINCT j.value AS cle FROM posts p, json_each(p.medias) j
    WHERE (p.statut IN ('programme', 'en_cours') OR (p.statut = 'echec' AND p.echoue_le >= ?)) AND j.value IN (SELECT value FROM json_each(?))`)
    .bind(new Date(instant - GARDE_APRES_ECHEC).toISOString(), JSON.stringify(cles))
    .all();
  return new Set(results.map((r) => r.cle));
};

export const libererMedias = async (env, medias, instant = new Date()) => {
  const gardees = await clesGardees(env, instant, medias);
  const inutiles = medias.filter((cle) => !gardees.has(cle));
  if (inutiles.length) await env.MEDIAS.delete(inutiles);
};

export const purgerOrphelins = async (env, instant) => {
  const { objects } = await env.MEDIAS.list({ limit: 1000 });
  const vieux = objects.filter((o) => o.uploaded.getTime() < instant - JOUR).map((o) => o.key);
  if (!vieux.length) return;
  const gardees = await clesGardees(env, instant, vieux);
  const orphelins = vieux.filter((cle) => !gardees.has(cle));
  if (orphelins.length) {
    await env.MEDIAS.delete(orphelins);
    await journaliser(env, 'medias_purges', { nombre: orphelins.length });
  }
};
