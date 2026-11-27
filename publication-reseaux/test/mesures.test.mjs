import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker.js';
import { CRON_MESURES, mesurer } from '../lib/mesures.js';
import { JPEG, PAGE, appeler, appelsGraph, deposer, fauxReseau, nouvelEnv, programmer } from './outils.mjs';

let env;
let reseau;
const LUNDI = new Date('2026-11-30T06:00:00.000Z');

const publie = (id, reseauPost, type, idPublie, publieLe = '2026-11-20T08:00:00.000Z', statut = 'publie') =>
  env.DB.base.prepare(`INSERT INTO posts (id, marque, reseau, type, legende, medias, date_prevue, statut, id_publie, permalien, accord, accord_le, cree_le, publie_le)
    VALUES (?, 'ma-marque', ?, ?, 'Légende | avec barre', '[]', ?, ?, ?, ?, 'ok du gérant', ?, ?, ?)`)
    .run(id, reseauPost, type, publieLe, statut, idPublie, `https://exemple.test/${id}`, publieLe, publieLe, publieLe);

beforeEach(() => {
  env = nouvelEnv();
  reseau = fauxReseau(env);
  publie('reel', 'instagram', 'reel', '1790001');
  publie('image', 'instagram', 'image', '1790002');
  publie('carrousel', 'instagram', 'carrousel', '1790003');
  publie('story', 'instagram', 'story', '1790004');
  publie('photo', 'facebook', 'photo', `${PAGE}_55`);
  publie('reelfb', 'facebook', 'reel', 'r77');
  publie('ancien', 'instagram', 'reel', '1790005', '2026-10-20T08:00:00.000Z');
  publie('annule', 'instagram', 'image', '1790006', '2026-11-21T08:00:00.000Z', 'annule');
  Object.assign(reseau.insights, {
    '1790001/insights': { views: 1200, reach: 900, likes: 80, comments: 5, shares: 12, saved: 30 },
    '1790002/insights': { views: 400, reach: 350, likes: 40, comments: 2, shares: 1, saved: 3, follows: 4 },
    '1790003/insights': { views: 500, reach: 420, likes: 50, comments: 0, shares: 2, saved: 9, follows: 1 },
    [`${PAGE}_55/insights`]: { post_media_view: 300, post_total_media_view_unique: 250, post_reactions_by_type_total: { like: 10, love: 2 } },
  });
});

const mesuresDe = (id) => env.DB.base.prepare('SELECT * FROM mesures WHERE post_id = ?').all(id);

test('relevé hebdomadaire : chiffres Instagram et Facebook rangés par post', async () => {
  await mesurer(env, LUNDI);

  const [reel] = appelsGraph(reseau, 'GET 1790001/insights');
  assert.equal(reel.params.metric, 'views,reach,likes,comments,shares,saved');
  assert.equal(appelsGraph(reseau, 'GET 1790002/insights')[0].params.metric, 'views,reach,likes,comments,shares,saved,follows');
  assert.equal(appelsGraph(reseau, `GET ${PAGE}_55/insights`)[0].params.access_token, 'jeton-page');
  assert.equal(appelsGraph(reseau, 'GET me/accounts').length, 1);

  assert.deepEqual(JSON.parse(mesuresDe('reel')[0].chiffres), { vues: 1200, couverture: 900, jaime: 80, commentaires: 5, partages: 12, enregistrements: 30 });
  assert.equal(JSON.parse(mesuresDe('image')[0].chiffres).abonnes, 4);
  assert.deepEqual(JSON.parse(mesuresDe('photo')[0].chiffres), { vues: 300, couverture: 250, jaime: 12 });
  assert.match(JSON.parse(mesuresDe('reelfb')[0].chiffres).erreur, /Pas de statistiques/);
  assert.equal(mesuresDe('reelfb')[0].releve_le, LUNDI.toISOString());

  assert.equal(mesuresDe('story').length, 0, 'statistiques de story disponibles 24 h seulement');
  assert.equal(mesuresDe('ancien').length, 0, 'plus de 28 jours');
  assert.equal(mesuresDe('annule').length, 0);
});

test('un second passage le même lundi ne relève pas deux fois', async () => {
  await mesurer(env, LUNDI);
  const appels = reseau.appels.length;
  await mesurer(env, new Date(LUNDI.getTime() + 10 * 60_000));
  assert.equal(reseau.appels.length, appels);
  await mesurer(env, new Date(LUNDI.getTime() + 7 * 86_400_000));
  assert.ok(reseau.appels.length > appels, 'la semaine suivante, nouveau relevé');
});

test('le cron du lundi lance les mesures', async () => {
  const attentes = [];
  await worker.scheduled({ cron: CRON_MESURES, scheduledTime: LUNDI.getTime() }, env, { waitUntil: (p) => attentes.push(p) });
  await Promise.all(attentes);
  assert.equal(mesuresDe('reel').length, 1);
});

test('GET /api/mesures : posts publiés depuis une date, avec le dernier relevé', async () => {
  await mesurer(env, LUNDI);
  assert.equal((await appeler(env, 'GET', '/api/mesures')).statut, 400);
  const { statut, donnees } = await appeler(env, 'GET', '/api/mesures?depuis=2026-11-01');
  assert.equal(statut, 200);
  assert.deepEqual(donnees.mesures.map((m) => m.id).sort(), ['carrousel', 'image', 'photo', 'reel', 'reelfb', 'story']);
  const reel = donnees.mesures.find((m) => m.id === 'reel');
  assert.equal(reel.chiffres.vues, 1200);
  assert.equal(reel.permalien, 'https://exemple.test/reel');
  assert.equal(donnees.mesures.find((m) => m.id === 'story').chiffres, null);
});

test('le passage du lundi efface les médias orphelins de plus de 24 h, garde les autres', async () => {
  const vieilOrphelin = await deposer(env, JPEG, 'a.jpg');
  const jeuneOrphelin = await deposer(env, JPEG, 'b.jpg');
  const utile = await deposer(env, JPEG, 'c.jpg');
  await programmer(env, { type: 'image', medias: [utile] });
  const ilYaDeuxJours = new Date(Date.now() - 2 * 86_400_000);
  env.MEDIAS.objets.get(vieilOrphelin).uploaded = ilYaDeuxJours;
  env.MEDIAS.objets.get(utile).uploaded = ilYaDeuxJours;

  const attentes = [];
  await worker.scheduled({ cron: CRON_MESURES, scheduledTime: Date.now() }, env, { waitUntil: (p) => attentes.push(p) });
  await Promise.all(attentes);
  assert.deepEqual([...env.MEDIAS.objets.keys()].sort(), [jeuneOrphelin, utile].sort());
});
