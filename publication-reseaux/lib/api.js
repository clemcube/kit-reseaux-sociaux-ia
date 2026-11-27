import { Refus, STATUTS, accordValide, journaliser, libererMedias, lirePost } from './base.js';
import { egaux, nouvelId } from './crypto.js';
import { dateParis, jourParis } from './heure.js';
import { MO, cleValide, deposerMedia, extension, servirMedia } from './medias.js';
import { essayer } from './publication.js';

const MINUTE = 60_000;
const JOUR = 86_400_000;
const AVANCE_MIN = 10 * MINUTE;
export const PLAFOND_PAR_DEFAUT = 2;
const VIDEOS = ['mp4', 'mov'];
const TYPES = {
  instagram: {
    reel: { min: 1, max: 1, formats: VIDEOS, attendu: 'une vidéo mp4 ou mov' },
    image: { min: 1, max: 1, formats: ['jpg'], attendu: 'une image JPEG' },
    story: { min: 1, max: 1, formats: ['jpg', ...VIDEOS], attendu: 'une image JPEG ou une vidéo' },
    carrousel: { min: 2, max: 10, formats: ['jpg', ...VIDEOS], attendu: 'de 2 à 10 images JPEG ou vidéos' },
  },
  facebook: {
    photo: { min: 1, max: 1, formats: ['jpg', 'png'], attendu: 'une image JPEG ou PNG de 4 Mo au plus', tailleMax: 4 * MO },
    video: { min: 1, max: 1, formats: VIDEOS, attendu: 'une vidéo mp4 ou mov' },
    reel: { min: 1, max: 1, formats: VIDEOS, attendu: 'une vidéo mp4 ou mov' },
  },
};
const ROBOTS = 'User-agent: *\nAllow: /m/\nDisallow: /\n';

const reponse = (donnees, statut = 200) =>
  new Response(JSON.stringify(donnees), { status: statut, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

const corps = async (request) => {
  try {
    return await request.json();
  } catch {
    throw new Refus('Requête illisible : JSON attendu.');
  }
};

const autoriser = async (request, env) => {
  if (!env.JETON_ADMIN) throw new Refus('Service non configuré : secret JETON_ADMIN absent.', 503);
  const fourni = request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!fourni || !(await egaux(fourni, env.JETON_ADMIN))) throw new Refus('Jeton absent ou invalide.', 401);
};

const datePrevue = (texte, instant) => {
  if (typeof texte !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?Z$/.test(texte) || Number.isNaN(Date.parse(texte))) {
    throw new Refus('date_prevue attendue en UTC au format ISO, par exemple 2026-12-01T06:30:00Z (programmer.mjs convertit l\'heure de Paris).');
  }
  const date = new Date(texte);
  if (date - instant < AVANCE_MIN) throw new Refus('La date doit être au moins 10 minutes dans le futur.');
  return date.toISOString();
};

const verifierLegende = (reseau, type, legende) => {
  if (typeof legende !== 'string') throw new Refus('La légende doit être un texte (vide si aucune).');
  if (reseau !== 'instagram') return;
  if (type === 'story' && legende.trim()) throw new Refus('Instagram ne publie pas de légende sur une story : laissez la légende vide.');
  if ([...legende].length > 2200) throw new Refus('La légende dépasse 2 200 caractères (limite Instagram).');
  if ((legende.match(/#[\p{L}\p{N}_]+/gu) ?? []).length > 5) throw new Refus('Plus de 5 hashtags : limite annoncée par Instagram le 18/12/2025 (source de seconde main, à revérifier sur la doc Meta).');
  if ((legende.match(/@[\w.]+/g) ?? []).length > 20) throw new Refus('Plus de 20 mentions : Instagram refuse la légende.');
};

const verifierMedias = async (env, reseau, type, medias) => {
  const regle = TYPES[reseau][type];
  const liste = Array.isArray(medias) ? medias : [];
  if (liste.length < regle.min || liste.length > regle.max) throw new Refus(`Un post ${type} sur ${reseau} demande ${regle.attendu} (${liste.length} reçu).`);
  for (const cle of liste) {
    const objet = cleValide(cle) && (await env.MEDIAS.head(cle));
    if (!objet) throw new Refus(`Média introuvable : ${String(cle).slice(0, 60)}. Déposez-le d'abord (programmer.mjs le fait).`);
    if (!regle.formats.includes(extension(cle)) || objet.size > (regle.tailleMax ?? Infinity)) throw new Refus(`Un post ${type} sur ${reseau} demande ${regle.attendu} : ${cle} ne convient pas.`);
  }
  return liste;
};

const verifierPlafond = async (env, compte, date) => {
  const plafond = compte.plafond_jour ?? PLAFOND_PAR_DEFAUT;
  const jour = jourParis(date);
  const instant = Date.parse(date);
  const { results } = await env.DB.prepare("SELECT date_prevue FROM posts WHERE marque = ? AND reseau = ? AND statut IN ('programme', 'en_cours', 'publie') AND date_prevue BETWEEN ? AND ?")
    .bind(compte.marque, compte.reseau, new Date(instant - JOUR).toISOString(), new Date(instant + JOUR).toISOString())
    .all();
  const deja = results.filter((p) => jourParis(p.date_prevue) === jour).length;
  if (deja >= plafond) throw new Refus(`Plafond atteint pour ${compte.libelle} le ${jour} : ${deja} post(s) déjà prévu(s), ${plafond} par jour au plus.`, 409);
};

const creerPost = async ({ request, env }) => {
  const donnees = await corps(request);
  const instant = new Date();
  if (!accordValide(donnees.accord)) throw new Refus('Accord manquant : sans accord écrit (--accord "ok de <qui valide> le JJ/MM à HH h"), rien n\'est programmé.');
  const compte = await env.DB.prepare('SELECT * FROM comptes WHERE marque = ? AND reseau = ?').bind(String(donnees.marque), String(donnees.reseau)).first();
  if (!compte) {
    const { results } = await env.DB.prepare('SELECT marque, reseau FROM comptes ORDER BY marque, reseau').all();
    throw new Refus(`Compte inconnu : ${donnees.marque} sur ${donnees.reseau}. Comptes enregistrés : ${results.map((c) => `${c.marque} ${c.reseau}`).join(', ') || 'aucun'}.`);
  }
  if (!TYPES[compte.reseau][donnees.type]) throw new Refus(`Le type « ${donnees.type} » n'existe pas sur ${compte.reseau} : ${Object.keys(TYPES[compte.reseau]).join(', ')}.`);
  const date = datePrevue(donnees.date_prevue, instant);
  const legende = donnees.legende ?? '';
  verifierLegende(compte.reseau, donnees.type, legende);
  const medias = await verifierMedias(env, compte.reseau, donnees.type, donnees.medias);
  await verifierPlafond(env, compte, date);

  const id = nouvelId();
  const maintenant = instant.toISOString();
  await env.DB.prepare('INSERT INTO posts (id, marque, reseau, type, legende, medias, date_prevue, accord, accord_le, cree_le) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, compte.marque, compte.reseau, donnees.type, legende, JSON.stringify(medias), date, donnees.accord.trim(), maintenant, maintenant)
    .run();
  await journaliser(env, 'post_cree', { compte: `${compte.marque} ${compte.reseau}`, type: donnees.type, date_prevue: date, accord: donnees.accord.trim() }, id);
  return reponse({ post: lirePost(await env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first()) }, 201);
};

const listerPosts = async ({ env, url }) => {
  const statut = url.searchParams.get('statut');
  if (statut && !STATUTS.includes(statut)) throw new Refus(`Statut inconnu : ${statut}. Statuts : ${STATUTS.join(', ')}.`);
  const requete = statut
    ? env.DB.prepare('SELECT * FROM posts WHERE statut = ? ORDER BY date_prevue DESC LIMIT 500').bind(statut)
    : env.DB.prepare('SELECT * FROM posts ORDER BY date_prevue DESC LIMIT 500');
  return reponse({ posts: (await requete.all()).results.map(lirePost) });
};

const chargerPost = async (env, id) => {
  const post = lirePost(await env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first());
  if (!post) throw new Refus(`Post inconnu : ${id}.`, 404);
  return post;
};

const annulerPost = async ({ env, params: [id] }) => {
  const post = await chargerPost(env, id);
  const { meta } = await env.DB.prepare("UPDATE posts SET statut = 'annule' WHERE id = ? AND statut IN ('programme', 'en_cours')").bind(id).run();
  if (!meta.changes) throw new Refus(`Ce post est au statut « ${post.statut} » : rien à annuler.`, 409);
  await journaliser(env, 'annule', { statut_avant: post.statut }, id);
  await libererMedias(env, post.medias);
  return reponse({ id, statut: 'annule' });
};

const essaiPost = async ({ env, params: [id] }) => {
  const post = await chargerPost(env, id);
  if (!['programme', 'en_cours'].includes(post.statut)) throw new Refus(`Essai impossible : le post est au statut « ${post.statut} » et ses médias ne sont plus servis.`, 409);
  return reponse(await essayer(env, post));
};

const relancerPost = async ({ request, env, params: [id] }) => {
  const post = await chargerPost(env, id);
  const { date_prevue: texte, page_verifiee: pageVerifiee } = await corps(request);
  if (post.statut !== 'echec') throw new Refus(`Seul un post en échec se relance : celui-ci est au statut « ${post.statut} ».`, 409);
  if (post.envoi_tente_le && pageVerifiee !== true) {
    throw new Refus(`L'envoi à Facebook du ${dateParis(post.envoi_tente_le)} est resté sans réponse claire : Meta a peut-être publié. Vérifiez la page Facebook ; si le post n'y est pas, relancez avec --j-ai-verifie-la-page.`, 409);
  }
  const date = datePrevue(texte, new Date());
  for (const cle of post.medias) {
    if (!(await env.MEDIAS.head(cle))) throw new Refus('Média effacé (plus de 7 jours après l\'échec) : reprogrammez le post avec programmer.mjs.', 409);
  }
  await verifierPlafond(env, await env.DB.prepare('SELECT * FROM comptes WHERE marque = ? AND reseau = ?').bind(post.marque, post.reseau).first(), date);
  const { meta } = await env.DB.prepare(`UPDATE posts SET statut = 'programme', date_prevue = ?, tentatives = 0, erreur = NULL, id_conteneurs = NULL, prochain_essai = NULL,
    echoue_le = NULL, alerte_echec_le = NULL, alerte_retard_le = NULL, envoi_tente_le = NULL, verrou_jusqua = NULL WHERE id = ? AND statut = 'echec'`)
    .bind(date, id)
    .run();
  if (!meta.changes) throw new Refus('Le post a changé entre-temps : relancez la commande.', 409);
  await journaliser(env, 'relance', { date_prevue: date, page_verifiee: pageVerifiee === true }, id);
  return reponse({ id, statut: 'programme', date_prevue: date });
};

const sondePublique = async (env) => {
  const { n } = await env.DB.prepare("SELECT count(*) AS n FROM posts WHERE statut IN ('programme', 'en_cours') AND date_prevue < ?").bind(new Date(Date.now() - 30 * MINUTE).toISOString()).first();
  return new Response(n ? 'retard' : 'ok', { status: n ? 503 : 200, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
};

const sante = async ({ env }) => {
  const instant = new Date();
  const maintenant = instant.toISOString();
  const [retard, derniere, echecs, programmes] = await Promise.all([
    env.DB.prepare("SELECT min(date_prevue) AS d FROM posts WHERE statut IN ('programme', 'en_cours') AND date_prevue < ?").bind(maintenant).first(),
    env.DB.prepare("SELECT max(publie_le) AS d FROM posts WHERE statut = 'publie'").first(),
    env.DB.prepare("SELECT count(*) AS n FROM posts WHERE statut = 'echec' AND echoue_le >= ?").bind(new Date(instant - 7 * JOUR).toISOString()).first(),
    env.DB.prepare("SELECT count(*) AS n FROM posts WHERE statut = 'programme'").first(),
  ]);
  return reponse({
    maintenant,
    retard_minutes: retard.d ? Math.floor((instant - Date.parse(retard.d)) / MINUTE) : null,
    derniere_publication: derniere.d,
    echecs_7_jours: echecs.n,
    programmes: programmes.n,
  });
};

const listerMesures = async ({ env, url }) => {
  const depuis = url.searchParams.get('depuis') ?? '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(depuis)) throw new Refus('Paramètre depuis attendu au format AAAA-MM-JJ.');
  const { results } = await env.DB.prepare(`SELECT p.id, p.marque, p.reseau, p.type, p.legende, p.publie_le, p.permalien, m.releve_le, m.chiffres
    FROM posts p LEFT JOIN mesures m ON m.post_id = p.id AND m.releve_le = (SELECT max(releve_le) FROM mesures WHERE post_id = p.id)
    WHERE p.statut = 'publie' AND p.publie_le >= ? ORDER BY p.publie_le`).bind(depuis).all();
  return reponse({ mesures: results.map((r) => ({ ...r, chiffres: r.chiffres && JSON.parse(r.chiffres) })) });
};

const listerComptes = async ({ env }) =>
  reponse({ comptes: (await env.DB.prepare('SELECT marque, reseau, id_meta, libelle, plafond_jour FROM comptes ORDER BY marque, reseau').all()).results });

const enregistrerCompte = async ({ request, env }) => {
  const { marque, reseau, id_meta: idMeta, libelle, plafond_jour: plafond = null } = await corps(request);
  if (!/^[a-z0-9-]{2,30}$/.test(marque ?? '')) throw new Refus('marque : minuscules, chiffres et tirets, par exemple ma-marque.');
  if (!TYPES[reseau]) throw new Refus('reseau : instagram ou facebook.');
  if (!/^\d{5,25}$/.test(idMeta ?? '')) throw new Refus('id_meta : identifiant numérique Meta (ig_user_id ou page_id).');
  if (typeof libelle !== 'string' || !libelle.trim() || libelle.length > 80) throw new Refus('libelle : texte de 1 à 80 caractères.');
  if (plafond !== null && !(Number.isInteger(plafond) && plafond >= 1 && plafond <= 20)) throw new Refus('plafond_jour : entier de 1 à 20, ou absent pour le plafond par défaut.');
  await env.DB.prepare('INSERT INTO comptes (marque, reseau, id_meta, libelle, plafond_jour) VALUES (?, ?, ?, ?, ?) ON CONFLICT (marque, reseau) DO UPDATE SET id_meta = excluded.id_meta, libelle = excluded.libelle, plafond_jour = excluded.plafond_jour')
    .bind(marque, reseau, idMeta, libelle.trim(), plafond)
    .run();
  await journaliser(env, 'compte_enregistre', { marque, reseau, id_meta: idMeta, plafond_jour: plafond });
  return reponse({ compte: { marque, reseau, id_meta: idMeta, libelle: libelle.trim(), plafond_jour: plafond } });
};

const ROUTES = [
  ['POST', /^\/api\/medias$/, ({ request, env, url }) => deposerMedia(request, env, url).then((d) => reponse(d))],
  ['POST', /^\/api\/posts$/, creerPost],
  ['GET', /^\/api\/posts$/, listerPosts],
  ['POST', /^\/api\/posts\/([\w-]+)\/annuler$/, annulerPost],
  ['POST', /^\/api\/posts\/([\w-]+)\/essai$/, essaiPost],
  ['POST', /^\/api\/posts\/([\w-]+)\/relancer$/, relancerPost],
  ['GET', /^\/api\/sante$/, sante],
  ['GET', /^\/api\/mesures$/, listerMesures],
  ['GET', /^\/api\/comptes$/, listerComptes],
  ['PUT', /^\/api\/comptes$/, enregistrerCompte],
];

export const repondre = async (request, env) => {
  const url = new URL(request.url);
  if (url.pathname.startsWith('/m/') && ['GET', 'HEAD'].includes(request.method)) return servirMedia(env, url.pathname.slice(3), request.method);
  if (url.pathname === '/sante' && request.method === 'GET') return sondePublique(env);
  if (url.pathname === '/robots.txt') return new Response(ROBOTS, { headers: { 'Content-Type': 'text/plain' } });
  if (!url.pathname.startsWith('/api/')) return new Response('Introuvable', { status: 404 });
  try {
    await autoriser(request, env);
    const route = ROUTES.find(([methode, motif]) => methode === request.method && motif.test(url.pathname));
    if (!route) throw new Refus('Adresse inconnue.', 404);
    return await route[2]({ request, env, url, params: url.pathname.match(route[1]).slice(1) });
  } catch (erreur) {
    if (erreur instanceof Refus) return reponse({ erreur: erreur.message }, erreur.statut);
    console.error(erreur);
    return reponse({ erreur: 'Erreur interne, voir les journaux du Worker.' }, 500);
  }
};
