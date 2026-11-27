import { journaliser, purgerOrphelins } from './base.js';
import { clientMeta } from './meta.js';
import { avecBudget, surveiller } from './passage.js';

export const CRON_MESURES = '*/10 6-7 * * MON';
const JOUR = 86_400_000;
const FENETRE = 28 * JOUR;
const POSTS_PAR_PASSAGE = 100;
const RESERVE_FIN_DE_PASSAGE = 2 + 4 + 3;
const FIL = 'views,reach,likes,comments,shares,saved';
const ROUTES = {
  'instagram reel': (post) => [`${post.id_publie}/insights`, FIL],
  'instagram image': (post) => [`${post.id_publie}/insights`, `${FIL},follows`],
  'instagram carrousel': (post) => [`${post.id_publie}/insights`, `${FIL},follows`],
  'facebook photo': (post) => [`${post.id_publie}/insights`, 'post_media_view,post_total_media_view_unique,post_reactions_by_type_total'],
  'facebook reel': (post) => [`${post.id_publie}/video_insights`, 'blue_reels_play_count,post_impressions_unique,post_video_likes_by_reaction_type'],
  'facebook video': (post) => [`${post.id_publie}/video_insights`, 'total_video_views,total_video_views_unique'],
};
const NOMS = {
  views: 'vues',
  reach: 'couverture',
  likes: 'jaime',
  comments: 'commentaires',
  shares: 'partages',
  saved: 'enregistrements',
  follows: 'abonnes',
  post_media_view: 'vues',
  post_total_media_view_unique: 'couverture',
  post_reactions_by_type_total: 'jaime',
  blue_reels_play_count: 'vues',
  post_impressions_unique: 'couverture',
  post_video_likes_by_reaction_type: 'jaime',
  total_video_views: 'vues',
  total_video_views_unique: 'couverture',
};

const valeur = (metrique) => {
  const brute = metrique.values?.[0]?.value ?? metrique.total_value?.value;
  return brute !== null && typeof brute === 'object' ? Object.values(brute).reduce((a, b) => a + b, 0) : brute;
};

const relever = async (meta, post) => {
  const [chemin, metriques] = ROUTES[`${post.reseau} ${post.type}`](post);
  const jeton = post.reseau === 'facebook' ? await meta.jetonPage(post.id_meta) : undefined;
  const { data } = await meta.lire(chemin, { metric: metriques }, jeton);
  return Object.fromEntries(data.map((m) => [NOMS[m.name] ?? m.name, valeur(m)]));
};

export const mesurer = async (brut, instant = new Date()) => {
  const env = avecBudget(brut);
  const meta = clientMeta(env);
  const debutDuJour = `${instant.toISOString().slice(0, 10)}T00:00:00.000Z`;
  const { results } = await env.DB.prepare(`SELECT p.*, c.id_meta FROM posts p JOIN comptes c ON c.marque = p.marque AND c.reseau = p.reseau
    WHERE p.statut = 'publie' AND p.type <> 'story' AND p.id_publie IS NOT NULL AND p.publie_le >= ?
    AND NOT EXISTS (SELECT 1 FROM mesures m WHERE m.post_id = p.id AND m.releve_le >= ?) ORDER BY p.publie_le LIMIT ?`)
    .bind(new Date(instant - FENETRE).toISOString(), debutDuJour, POSTS_PAR_PASSAGE)
    .all();
  const insertions = [];
  for (const post of results) {
    if (env.budget.reste() < RESERVE_FIN_DE_PASSAGE + 2) break;
    const chiffres = await relever(meta, post).catch((erreur) => ({ erreur: erreur.message }));
    insertions.push(env.DB.prepare('INSERT INTO mesures (post_id, releve_le, chiffres) VALUES (?, ?, ?)').bind(post.id, instant.toISOString(), JSON.stringify(chiffres)));
  }
  if (!insertions.length) return;
  await env.DB.batch(insertions);
  await journaliser(env, 'mesures', { posts: insertions.length, sous_requetes: env.budget.utilises });
};

export const passageDuLundi = (brut, instant) => {
  const env = avecBudget(brut);
  return surveiller(env, instant, 'du lundi', async () => {
    await mesurer(env, instant);
    await purgerOrphelins(env, instant);
  });
};
