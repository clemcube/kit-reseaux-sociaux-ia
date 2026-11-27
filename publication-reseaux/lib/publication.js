import { alerter } from './alerte.js';
import { accordValide, journaliser, libererMedias, lirePost } from './base.js';
import { dateParis } from './heure.js';
import { estVideo } from './medias.js';
import { ErreurMeta, clientMeta, sans } from './meta.js';
import { avecBudget, surveiller } from './passage.js';

const MINUTE = 60_000;
const DELAIS_ENTRE_ESSAIS = [5 * MINUTE, 15 * MINUTE, 60 * MINUTE];
const TENTATIVES_MAX = DELAIS_ENTRE_ESSAIS.length + 1;
const DUREE_VERROU = 15 * MINUTE;
const RETARD_ALERTE = 30 * MINUTE;
const ALERTES_PAR_PASSAGE = 2;
const RESERVE_FIN_DE_PASSAGE = 1 + 2 * ALERTES_PAR_PASSAGE + 3;
const coutMaximal = (post) => 11 + (post.reseau === 'facebook' ? 6 : post.type === 'carrousel' ? 2 * post.medias.length + 5 : 5);

class ConteneurRate extends Error {}
class EnvoiIncertain extends Error {}

const adresseMedia = (env, cle) => `${env.ADRESSE_PUBLIQUE}/m/${cle}`;

const parametresInstagram = (env, post, cle) => {
  const adresse = adresseMedia(env, cle);
  const media = estVideo(cle) ? { video_url: adresse } : { image_url: adresse };
  if (post.type === 'reel') return { media_type: 'REELS', video_url: adresse, caption: post.legende, share_to_feed: true };
  if (post.type === 'story') return { media_type: 'STORIES', ...media };
  return { ...media, caption: post.legende };
};

const parametresEnfant = (env, cle) =>
  estVideo(cle) ? { media_type: 'VIDEO', video_url: adresseMedia(env, cle), is_carousel_item: true } : { image_url: adresseMedia(env, cle), is_carousel_item: true };

const creerConteneur = async (meta, post, params) => (await meta.ecrire(`${post.id_meta}/media`, sans(params))).id;

const creerConteneurs = async (env, meta, post) => {
  if (post.type !== 'carrousel') return { enfants: [], conteneur: await creerConteneur(meta, post, parametresInstagram(env, post, post.medias[0])) };
  const enfants = [];
  for (const cle of post.medias) enfants.push(await creerConteneur(meta, post, parametresEnfant(env, cle)));
  return { enfants, conteneur: null };
};

const statutConteneur = async (meta, id) => {
  const { status_code: code, status } = await meta.lire(id, { fields: 'status_code,status' });
  if (code === 'ERROR' || code === 'EXPIRED') throw new ConteneurRate(`Conteneur Instagram ${id} en ${code} (${status}).`);
  return code;
};

const preparerInstagram = async (meta, post, depart, sauver) => {
  let etat = depart;
  const lus = [];
  if (!etat.conteneur) {
    for (const id of etat.enfants) lus.push({ id, statut: await statutConteneur(meta, id) });
    if (lus.some((c) => c.statut !== 'FINISHED')) return { etat, statut: 'IN_PROGRESS', conteneurs: lus };
    etat = await sauver({ ...etat, conteneur: await creerConteneur(meta, post, { media_type: 'CAROUSEL', children: etat.enfants.join(','), caption: post.legende }) });
  }
  const statut = await statutConteneur(meta, etat.conteneur);
  return { etat, statut, conteneurs: [...lus, { id: etat.conteneur, statut }] };
};

const lireQuota = async (meta, post) => {
  const [{ quota_usage: utilise, config }] = (await meta.lire(`${post.id_meta}/content_publishing_limit`, { fields: 'quota_usage,config' })).data;
  return { utilise, total: config.quota_total };
};

const retrouverPublie = async (meta, post) => {
  const { data } = await meta.lire(`${post.id_meta}/${post.type === 'story' ? 'stories' : 'media'}`, { fields: 'id,caption,timestamp,permalink', limit: 10 });
  return data.find((m) => Date.parse(m.timestamp) >= Date.parse(post.cree_le) - 5 * MINUTE && (post.type === 'story' || (m.caption ?? '') === post.legende));
};

const sauverEtat = async (env, post, etat) => {
  await env.DB.prepare('UPDATE posts SET id_conteneurs = ? WHERE id = ?').bind(JSON.stringify(etat), post.id).run();
  return etat;
};

const toujoursEnCours = async (env, id) => (await env.DB.prepare('SELECT statut FROM posts WHERE id = ?').bind(id).first()).statut === 'en_cours';

const marquerPublie = async ({ env, instant }, post, idPublie, permalien = null) => {
  await env.DB.prepare("UPDATE posts SET statut = 'publie', id_publie = ?, permalien = ?, publie_le = ?, erreur = NULL, prochain_essai = NULL WHERE id = ?")
    .bind(idPublie, permalien, instant.toISOString(), post.id)
    .run();
  await journaliser(env, 'publie', { id_publie: idPublie }, post.id);
  await libererMedias(env, post.medias, instant);
};

const noterPermalien = (env, post, permalien) => env.DB.prepare('UPDATE posts SET permalien = ? WHERE id = ?').bind(permalien, post.id).run();
const noterEnvoiTente = ({ env, instant }, post) => env.DB.prepare('UPDATE posts SET envoi_tente_le = ? WHERE id = ?').bind(instant.toISOString(), post.id).run();

const avancerInstagram = async (ctx, post) => {
  const { env, meta } = ctx;
  const depart = post.id_conteneurs ?? (await sauverEtat(env, post, await creerConteneurs(env, meta, post)));
  const { etat, statut } = await preparerInstagram(meta, post, depart, (nouvel) => sauverEtat(env, post, nouvel));
  if (statut === 'IN_PROGRESS') return journaliser(env, 'en_traitement', { conteneur: etat.conteneur ?? etat.enfants }, post.id);
  if (statut === 'PUBLISHED') {
    const retrouve = await retrouverPublie(meta, post);
    return marquerPublie(ctx, post, retrouve?.id ?? null, retrouve?.permalink ?? null);
  }
  if (statut !== 'FINISHED') throw new ErreurMeta(`Statut de conteneur inattendu : ${statut}.`);
  const quota = await lireQuota(meta, post);
  if (quota.utilise >= quota.total) return journaliser(env, 'quota_atteint', quota, post.id);
  if (!(await toujoursEnCours(env, post.id))) return;
  const { id } = await meta.ecrire(`${post.id_meta}/media_publish`, { creation_id: etat.conteneur });
  await marquerPublie(ctx, post, id);
  await noterPermalien(env, post, (await meta.lire(id, { fields: 'permalink' })).permalink);
};

const etapeFinie = (etape) => ['complete', 'completed'].includes(etape?.status);
const envoiTermine = (status) => (status.uploading_phase ? etapeFinie(status.uploading_phase) : ['upload_complete', 'ready'].includes(status.video_status));
const videoRatee = (status) =>
  ['error', 'upload_failed', 'expired'].includes(status.video_status) || [status.uploading_phase, status.processing_phase, status.publishing_phase].some((etape) => etape?.status === 'error');

const avancerFacebook = async (ctx, post) => {
  const { env, meta } = ctx;
  const page = post.id_meta;
  if (post.type !== 'reel' && post.envoi_tente_le && !post.id_conteneurs) {
    throw new EnvoiIncertain(`Envoi à Facebook du ${dateParis(post.envoi_tente_le)} resté sans réponse claire : Meta a peut-être publié. Vérifiez la page Facebook avant de relancer.`);
  }
  const jeton = await meta.jetonPage(page);
  const adresse = adresseMedia(env, post.medias[0]);
  if (post.type === 'photo') {
    await noterEnvoiTente(ctx, post);
    const { post_id: idPost } = await meta.ecrire(`${page}/photos`, sans({ url: adresse, caption: post.legende }), jeton);
    return marquerPublie(ctx, post, idPost, `https://www.facebook.com/${idPost}`);
  }
  let etat = post.id_conteneurs;
  if (!etat) {
    if (post.type === 'video') {
      await noterEnvoiTente(ctx, post);
      etat = { conteneur: (await meta.ecrire(`${page}/videos`, sans({ file_url: adresse, description: post.legende }), jeton)).id };
    } else {
      const { video_id: video } = await meta.ecrire(`${page}/video_reels`, { upload_phase: 'start' }, jeton);
      await meta.envoyerVideo(video, adresse, jeton);
      etat = { conteneur: video };
    }
    await sauverEtat(env, post, etat);
  }
  const { status } = await meta.lire(etat.conteneur, { fields: 'status' }, jeton);
  if (videoRatee(status)) throw new ConteneurRate(`Vidéo Facebook ${etat.conteneur} en erreur chez Meta (${status.video_status}).`);
  const dejaPubliee = status.publishing_phase?.publish_status === 'published';
  if (!dejaPubliee && !envoiTermine(status)) return journaliser(env, 'en_traitement', { video: etat.conteneur, status }, post.id);
  if (!(await toujoursEnCours(env, post.id))) return;
  if (post.type === 'reel' && !dejaPubliee) {
    await meta.ecrire(`${page}/video_reels`, sans({ video_id: etat.conteneur, upload_phase: 'finish', video_state: 'PUBLISHED', description: post.legende }), jeton);
  }
  await marquerPublie(ctx, post, etat.conteneur);
  const { permalink_url: lien } = await meta.lire(etat.conteneur, { fields: 'permalink_url' }, jeton);
  await noterPermalien(env, post, lien.startsWith('/') ? `https://www.facebook.com${lien}` : lien);
};

const noterErreur = async ({ env, instant }, post, erreur) => {
  const tentatives = post.tentatives + 1;
  const definitif = erreur instanceof EnvoiIncertain || tentatives >= TENTATIVES_MAX;
  const sansEffetChezMeta = erreur instanceof ConteneurRate || erreur.refuseeParMeta === true;
  const { meta } = await env.DB.prepare(`UPDATE posts SET tentatives = ?, erreur = ?, statut = ?, prochain_essai = ?, echoue_le = ?
    ${erreur instanceof ConteneurRate ? ', id_conteneurs = NULL' : ''}${sansEffetChezMeta ? ', envoi_tente_le = NULL' : ''} WHERE id = ? AND statut = 'en_cours'`)
    .bind(tentatives, erreur.message, definitif ? 'echec' : 'en_cours', definitif ? null : new Date(+instant + DELAIS_ENTRE_ESSAIS[tentatives - 1]).toISOString(), definitif ? instant.toISOString() : null, post.id)
    .run();
  const evenement = !meta.changes ? 'erreur_apres_publication' : definitif ? 'echec' : 'tentative_ratee';
  await journaliser(env, evenement, { tentative: tentatives, erreur: erreur.message }, post.id);
};

const traiter = async (ctx, avant) => {
  const { env, instant } = ctx;
  if (!accordValide(avant.accord)) {
    await env.DB.prepare("UPDATE posts SET statut = 'echec', erreur = ?, echoue_le = ? WHERE id = ? AND statut IN ('programme', 'en_cours')")
      .bind('Accord écrit absent en base : publication refusée.', instant.toISOString(), avant.id)
      .run();
    return journaliser(env, 'refus_sans_accord', {}, avant.id);
  }
  const verrouille = await env.DB.prepare("UPDATE posts SET statut = 'en_cours', verrou_jusqua = ? WHERE id = ? AND statut IN ('programme', 'en_cours') AND (verrou_jusqua IS NULL OR verrou_jusqua < ?) RETURNING *")
    .bind(new Date(+instant + DUREE_VERROU).toISOString(), avant.id, instant.toISOString())
    .first();
  if (!verrouille) return;
  const post = { ...lirePost(verrouille), id_meta: avant.id_meta };
  try {
    await (post.reseau === 'instagram' ? avancerInstagram : avancerFacebook)(ctx, post);
  } catch (erreur) {
    await noterErreur(ctx, post, erreur);
  } finally {
    await env.DB.prepare('UPDATE posts SET verrou_jusqua = NULL WHERE id = ?').bind(post.id).run();
  }
};

const description = (post) => `post ${post.id} (${post.marque} ${post.reseau}, ${post.type}, prévu ${dateParis(post.date_prevue)})`;

const alerterSiBesoin = async (env, instant) => {
  const { results } = await env.DB.prepare(`SELECT * FROM posts WHERE (statut = 'echec' AND alerte_echec_le IS NULL)
    OR (statut IN ('programme', 'en_cours') AND date_prevue < ? AND alerte_retard_le IS NULL) ORDER BY date_prevue LIMIT ?`)
    .bind(new Date(instant - RETARD_ALERTE).toISOString(), ALERTES_PAR_PASSAGE)
    .all();
  for (const post of results) {
    const echec = post.statut === 'echec';
    const minutes = Math.floor((instant - Date.parse(post.date_prevue)) / MINUTE);
    const texte = echec
      ? `${description(post)} en échec : ${post.erreur}`
      : `${description(post)} en retard de ${minutes} minutes (statut ${post.statut}${post.erreur ? `, dernière erreur : ${post.erreur}` : ''}).`;
    if (await alerter(env, texte)) {
      await env.DB.prepare(`UPDATE posts SET ${echec ? 'alerte_echec_le' : 'alerte_retard_le'} = ? WHERE id = ?`).bind(instant.toISOString(), post.id).run();
    }
  }
};

export const passerPublications = (brut, instant = new Date()) => {
  const env = avecBudget(brut);
  return surveiller(env, instant, 'de publication', async () => {
    const ctx = { env, instant, meta: clientMeta(env) };
    const maintenant = instant.toISOString();
    const dus = await env.DB.prepare(`SELECT p.*, c.id_meta FROM posts p JOIN comptes c ON c.marque = p.marque AND c.reseau = p.reseau
      WHERE p.statut IN ('programme', 'en_cours') AND p.date_prevue <= ? AND (p.prochain_essai IS NULL OR p.prochain_essai <= ?)
      AND (p.verrou_jusqua IS NULL OR p.verrou_jusqua < ?) ORDER BY p.date_prevue LIMIT 10`)
      .bind(maintenant, maintenant, maintenant)
      .all();
    for (const ligne of dus.results) {
      const post = lirePost(ligne);
      if (env.budget.reste() - RESERVE_FIN_DE_PASSAGE < coutMaximal(post)) break;
      await traiter(ctx, post);
    }
    await alerterSiBesoin(env, instant);
  });
};

const essaiInstagram = async (env, meta, post) => {
  const { username } = await meta.lire(post.id_meta, { fields: 'username' });
  const quota = await lireQuota(meta, post);
  const { conteneurs } = await preparerInstagram(meta, post, await creerConteneurs(env, meta, post), async (etat) => etat);
  return { ok: true, reseau: 'instagram', compte: username, quota, conteneurs, publie: false };
};

const essaiFacebook = async (meta, post) => {
  const jeton = await meta.jetonPage(post.id_meta);
  const { name } = await meta.lire(post.id_meta, { fields: 'name' }, jeton);
  return { ok: true, reseau: 'facebook', page: name, jeton_de_page: true, publie: false };
};

export const essayer = async (brut, avant) => {
  const env = avecBudget(brut);
  const meta = clientMeta(env);
  const { id_meta: idMeta } = await env.DB.prepare('SELECT id_meta FROM comptes WHERE marque = ? AND reseau = ?').bind(avant.marque, avant.reseau).first();
  const post = { ...avant, id_meta: idMeta };
  let resultat;
  try {
    resultat = post.reseau === 'instagram' ? await essaiInstagram(env, meta, post) : await essaiFacebook(meta, post);
  } catch (erreur) {
    resultat = { ok: false, reseau: post.reseau, erreur: erreur.message };
  }
  await journaliser(env, 'essai', resultat, post.id);
  return resultat;
};
