import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../worker.js';

const SCHEMA = readFileSync(new URL('../schema.sql', import.meta.url), 'utf8');
export const JETON = 'jeton-admin-de-test';
export const ADRESSE = 'https://publication.test';
export const IG = '17841400000000001';
export const PAGE = '100000000000001';
export const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]);
export const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
export const MP4 = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32, 0, 0, 0, 0, 0x69, 0x73, 0x6f, 0x6d]);
export const MINUTE = 60_000;

export const VIDEO_ENVOYEE = { video_status: 'processing', uploading_phase: { status: 'complete' }, processing_phase: { status: 'not_started' }, publishing_phase: { status: 'not_started' } };
export const VIDEO_ENVOI_INTERROMPU = { video_status: 'processing', uploading_phase: { status: 'in_progress', bytes_transfered: 50002 }, processing_phase: { status: 'not_started' }, publishing_phase: { status: 'not_started' } };

const fauxD1 = () => {
  const base = new DatabaseSync(':memory:');
  base.exec(SCHEMA);
  return {
    base,
    prepare: (sql) => {
      let valeurs = [];
      const executer = () => ({ meta: { changes: Number(base.prepare(sql).run(...valeurs).changes) } });
      const requete = {
        bind: (...v) => ((valeurs = v), requete),
        first: async () => base.prepare(sql).get(...valeurs) ?? null,
        all: async () => ({ results: base.prepare(sql).all(...valeurs) }),
        run: async () => executer(),
        executer,
      };
      return requete;
    },
    batch: async (requetes) => {
      base.exec('BEGIN');
      try {
        const resultats = requetes.map((r) => r.executer());
        base.exec('COMMIT');
        return resultats;
      } catch (erreur) {
        base.exec('ROLLBACK');
        throw erreur;
      }
    },
  };
};

const fauxR2 = () => {
  const objets = new Map();
  const objet = (o, octets) => ({ size: o.octets.length, httpMetadata: { contentType: o.type }, body: new Response(octets).body, arrayBuffer: async () => octets.slice().buffer });
  return {
    objets,
    put: async (cle, corps, options = {}) => {
      objets.set(cle, { octets: new Uint8Array(await new Response(corps).arrayBuffer()), type: options.httpMetadata?.contentType, uploaded: new Date() });
      return { key: cle };
    },
    list: async () => ({ objects: [...objets].map(([key, o]) => ({ key, size: o.octets.length, uploaded: o.uploaded })), truncated: false }),
    get: async (cle, options = {}) => {
      const o = objets.get(cle);
      if (!o) return null;
      const { offset = 0, length = o.octets.length } = options.range ?? {};
      return objet(o, o.octets.slice(offset, offset + length));
    },
    head: async (cle) => (objets.has(cle) ? { size: objets.get(cle).octets.length, httpMetadata: { contentType: objets.get(cle).type } } : null),
    delete: async (cles) => [cles].flat().forEach((cle) => objets.delete(cle)),
  };
};

export const nouvelEnv = () => {
  const env = { DB: fauxD1(), MEDIAS: fauxR2(), JETON_ADMIN: JETON, META_JETON: 'jeton-systeme', TELEGRAM_JETON: 'jeton-telegram', TELEGRAM_CHAT: '42', ADRESSE_PUBLIQUE: ADRESSE };
  env.DB.base.prepare("INSERT INTO comptes (marque, reseau, id_meta, libelle) VALUES ('ma-marque', 'instagram', ?, 'Ma marque Instagram'), ('ma-marque', 'facebook', ?, 'Ma marque Facebook')").run(IG, PAGE);
  return env;
};

export const appeler = async (env, methode, chemin, { corps, jeton = JETON } = {}) => {
  const headers = new Headers();
  if (jeton) headers.set('Authorization', `Bearer ${jeton}`);
  let body;
  if (corps instanceof Uint8Array) {
    body = corps;
    headers.set('Content-Length', String(corps.length));
  } else if (corps !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(corps);
  }
  const reponse = await worker.fetch(new Request(`${ADRESSE}${chemin}`, { method: methode, headers, body }), env, { waitUntil: () => {} });
  const texte = await reponse.text();
  return { statut: reponse.status, donnees: reponse.headers.get('Content-Type')?.includes('json') ? JSON.parse(texte) : texte };
};

export const lireMedia = async (env, adresse) => {
  const reponse = await worker.fetch(new Request(adresse), env, { waitUntil: () => {} });
  return { statut: reponse.status, octets: new Uint8Array(await reponse.arrayBuffer()), type: reponse.headers.get('Content-Type') };
};

export const deposer = async (env, octets, nom) => {
  const { statut, donnees } = await appeler(env, 'POST', `/api/medias?nom=${encodeURIComponent(nom)}`, { corps: octets });
  if (statut !== 200) throw new Error(`dépôt refusé : ${statut} ${JSON.stringify(donnees)}`);
  return donnees.cle;
};

export const dansMinutes = (minutes, depuis = Date.now()) => new Date(depuis + minutes * MINUTE).toISOString();

export const programmer = async (env, champs = {}) => {
  const video = ['reel', 'video'].includes(champs.type ?? 'reel');
  const medias = champs.medias ?? [await deposer(env, video ? MP4 : JPEG, video ? 'video.mp4' : 'photo.jpg')];
  const corps = { marque: 'ma-marque', reseau: 'instagram', type: 'reel', legende: 'Une légende #mamarque', date_prevue: dansMinutes(20), accord: 'ok du gérant le 27/11 à 22 h', ...champs, medias };
  const { statut, donnees } = await appeler(env, 'POST', '/api/posts', { corps });
  if (statut !== 201) throw new Error(`création refusée : ${statut} ${JSON.stringify(donnees)}`);
  return donnees.post;
};

export const ligne = (env, id) => env.DB.base.prepare('SELECT * FROM posts WHERE id = ?').get(id);

const json = (donnees, statut = 200) => new Response(JSON.stringify(donnees), { status: statut, headers: { 'Content-Type': 'application/json' } });
const erreurGraph = (message, code = 2) => json({ error: { message, type: 'OAuthException', code, fbtrace_id: 'trace' } }, 400);
const erreurSimulee = ({ code, is_transient: transitoire, statut = 400 }) =>
  json({ error: { message: 'Erreur simulée', type: 'OAuthException', code, ...(transitoire === undefined ? {} : { is_transient: transitoire }), fbtrace_id: 'trace' } }, statut);
const delaiDepasse = () => new DOMException('The operation was aborted due to timeout', 'TimeoutError');

export const fauxReseau = (env) => {
  const reseau = {
    appels: [],
    telegram: [],
    mediasLus: [],
    statuts: new Map(),
    conteneurs: new Map(),
    publies: [],
    videos: new Map(),
    sequences: { reel: ['IN_PROGRESS', 'FINISHED'], video: ['FINISHED'], image: ['FINISHED'] },
    sequenceVideo: [VIDEO_ENVOYEE],
    pannes: {},
    delaisDepasses: {},
    erreursSimulees: [],
    avant: {},
    quota: { quota_usage: 0, total: 50 },
    insights: {},
    numero: 0,
  };
  const nouveau = (prefixe) => `${prefixe}${(reseau.numero += 1)}`;
  const decompter = (compteurs, nom) => {
    if (!compteurs[nom]) return false;
    compteurs[nom] -= 1;
    return true;
  };
  const allerChercher = async (adresse) => {
    const { statut } = await lireMedia(env, adresse);
    reseau.mediasLus.push({ adresse, statut });
    return statut === 200;
  };
  const nouvelleVideo = (id, publieeDOffice) => reseau.videos.set(id, { sequence: [...reseau.sequenceVideo], publiee: publieeDOffice });

  const repondre = async (methode, chemin, params, entetes, url) => {
    if (url.hostname === 'rupload.facebook.com') {
      if (entetes.get('Authorization') !== 'OAuth jeton-page') return erreurGraph('jeton de page attendu', 190);
      return (await allerChercher(entetes.get('file_url'))) ? json({ success: true }) : erreurGraph('Vidéo injoignable', 6000);
    }
    if (url.hostname !== 'graph.facebook.com') return new Response('', { status: 404 });

    if (methode === 'GET' && chemin === 'me/accounts') return json({ data: [{ id: PAGE, name: 'Ma marque', access_token: 'jeton-page' }] });
    if (methode === 'GET' && chemin === IG) return json({ id: IG, username: 'mamarque' });
    if (methode === 'GET' && chemin === PAGE) return json({ id: PAGE, name: 'Ma marque' });
    if (methode === 'GET' && chemin === `${IG}/content_publishing_limit`) {
      await reseau.avant.quota?.();
      return json({ data: [{ quota_usage: reseau.quota.quota_usage, config: { quota_total: reseau.quota.total, quota_duration: 86400 } }] });
    }
    if (methode === 'GET' && (chemin === `${IG}/media` || chemin === `${IG}/stories`)) return json({ data: [...reseau.publies].reverse() });
    if (methode === 'POST' && chemin === `${IG}/media`) {
      if (decompter(reseau.pannes, 'media')) return erreurGraph('Panne simulée à la création du conteneur');
      if (params.media_type !== 'CAROUSEL' && !(await allerChercher(params.image_url ?? params.video_url))) return erreurGraph('Media could not be fetched', 9004);
      if (params.media_type === 'CAROUSEL' && params.children.split(',').some((enfant) => reseau.statuts.get(enfant)?.[0] !== 'FINISHED')) return erreurGraph('Enfant pas prêt', 9007);
      const id = nouveau('c');
      const sorte = params.media_type === 'REELS' ? 'reel' : params.video_url ? 'video' : 'image';
      reseau.statuts.set(id, [...reseau.sequences[sorte]]);
      reseau.conteneurs.set(id, params);
      return json({ id });
    }
    if (methode === 'POST' && chemin === `${IG}/media_publish`) {
      if (decompter(reseau.pannes, 'publication')) return erreurGraph('Panne simulée à la publication');
      if (reseau.statuts.get(params.creation_id)?.[0] !== 'FINISHED') return erreurGraph('Media ID is not available', 9007);
      reseau.statuts.set(params.creation_id, ['PUBLISHED']);
      const id = nouveau('1790');
      reseau.publies.push({ id, caption: reseau.conteneurs.get(params.creation_id).caption, timestamp: new Date().toISOString().replace(/\.\d{3}Z$/, '+0000'), permalink: `https://www.instagram.com/reel/${id}/` });
      return json({ id });
    }
    if (methode === 'POST' && chemin === `${PAGE}/photos`) {
      if (decompter(reseau.pannes, 'photos')) return erreurGraph('Panne simulée sur les photos');
      if (params.access_token !== 'jeton-page') return erreurGraph('jeton de page attendu', 190);
      if (!(await allerChercher(params.url))) return erreurGraph('Photo injoignable', 324);
      const id = nouveau('');
      return json({ id, post_id: `${PAGE}_${id}` });
    }
    if (methode === 'POST' && chemin === `${PAGE}/videos`) {
      if (!(await allerChercher(params.file_url))) return erreurGraph('Vidéo injoignable', 6000);
      const id = nouveau('v');
      nouvelleVideo(id, true);
      return json({ id });
    }
    if (methode === 'POST' && chemin === `${PAGE}/video_reels`) {
      if (params.upload_phase === 'start') {
        const id = nouveau('r');
        nouvelleVideo(id, false);
        return json({ video_id: id, upload_url: `https://rupload.facebook.com/video-upload/${id}` });
      }
      reseau.videos.get(params.video_id).publiee = true;
      return json({ success: true });
    }
    if (methode === 'GET' && params.fields === 'status_code,status') {
      const sequence = reseau.statuts.get(chemin);
      const code = sequence.length > 1 ? sequence.shift() : sequence[0];
      return json({ id: chemin, status_code: code, status: code === 'ERROR' ? 'Error: 2207026' : code });
    }
    if (methode === 'GET' && params.fields === 'permalink') {
      if (decompter(reseau.pannes, 'permalien')) return erreurGraph('Panne simulée sur le permalien');
      return json({ id: chemin, permalink: `https://www.instagram.com/reel/${chemin}/` });
    }
    if (methode === 'GET' && params.fields === 'status') {
      await reseau.avant.statutVideo?.();
      const video = reseau.videos.get(chemin);
      const status = video.sequence.length > 1 ? video.sequence.shift() : video.sequence[0];
      return json({ id: chemin, status: video.publiee ? { ...status, publishing_phase: { status: 'complete', publish_status: 'published' } } : status });
    }
    if (methode === 'GET' && params.fields === 'permalink_url') return json({ id: chemin, permalink_url: `/reel/${chemin}/` });
    if (methode === 'GET' && /\/(video_)?insights$/.test(chemin)) {
      const donnees = reseau.insights[chemin];
      if (!donnees) return erreurGraph('Pas de statistiques', 100);
      return json({ data: Object.entries(donnees).map(([name, value]) => ({ name, period: 'lifetime', values: [{ value }] })) });
    }
    return erreurGraph(`Route non simulée : ${methode} ${chemin}`, 100);
  };

  globalThis.fetch = async (cible, options = {}) => {
    const url = new URL(cible);
    const methode = options.method ?? 'GET';
    if (url.hostname === 'api.telegram.org') {
      if (decompter(reseau.pannes, 'telegram')) return json({ ok: false }, 502);
      reseau.telegram.push(JSON.parse(options.body).text);
      return json({ ok: true });
    }
    const entetes = new Headers(options.headers);
    const params = Object.fromEntries(methode === 'GET' ? url.searchParams : new URLSearchParams(options.body ?? ''));
    const chemin = url.pathname.replace(/^\/(video-upload\/)?v27\.0\//, '');
    reseau.appels.push({ hote: url.hostname, methode, chemin, params, entetes: Object.fromEntries(entetes) });
    const etape = params.upload_phase === 'finish' ? 'finish' : chemin.split('/').pop();
    const simulee = (apresEffet) => {
      const rang = reseau.erreursSimulees.findIndex((e) => e.etape === etape && Boolean(e.apresEffet) === apresEffet);
      return rang < 0 ? null : reseau.erreursSimulees.splice(rang, 1)[0];
    };
    const avantEffet = simulee(false);
    if (avantEffet) return erreurSimulee(avantEffet);
    const reponse = await repondre(methode, chemin, params, entetes, url);
    const apresEffet = reponse.ok && simulee(true);
    if (apresEffet) return erreurSimulee(apresEffet);
    if (reponse.ok && decompter(reseau.delaisDepasses, etape)) throw delaiDepasse();
    return reponse;
  };
  return reseau;
};

export const appelsGraph = (reseau, motif) => reseau.appels.filter((a) => (typeof motif === 'string' ? `${a.methode} ${a.chemin}` === motif : motif.test(`${a.methode} ${a.chemin}`)));

export const compterSousRequetes = (env, plafond = Infinity) => {
  const compte = { d1: 0, r2: 0, fetch: 0 };
  let dansFetch = false;
  const compter = (champ) => {
    if (dansFetch) return;
    compte[champ] += 1;
    if (compte.d1 + compte.r2 + compte.fetch > plafond) throw new Error('Too many subrequests');
  };
  const prepare = env.DB.prepare;
  env.DB.prepare = (sql) => {
    const requete = prepare(sql);
    for (const methode of ['first', 'all', 'run']) {
      const originale = requete[methode];
      requete[methode] = (...a) => (compter('d1'), originale(...a));
    }
    return requete;
  };
  const batch = env.DB.batch;
  env.DB.batch = (...a) => (compter('d1'), batch(...a));
  for (const methode of ['get', 'put', 'head', 'delete', 'list']) {
    const originale = env.MEDIAS[methode];
    env.MEDIAS[methode] = (...a) => (compter('r2'), originale(...a));
  }
  const vrai = globalThis.fetch;
  globalThis.fetch = async (...a) => {
    compter('fetch');
    dansFetch = true;
    try {
      return await vrai(...a);
    } finally {
      dansFetch = false;
    }
  };
  return {
    remettre: () => Object.assign(compte, { d1: 0, r2: 0, fetch: 0 }),
    total: () => compte.d1 + compte.r2 + compte.fetch,
    detail: () => ({ ...compte, total: compte.d1 + compte.r2 + compte.fetch }),
  };
};
