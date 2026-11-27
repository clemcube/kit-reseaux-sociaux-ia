import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker.js';
import { CRON_MESURES } from '../lib/mesures.js';
import { passerPublications } from '../lib/publication.js';
import { IG, JPEG, MINUTE, PAGE, appelsGraph, compterSousRequetes, dansMinutes, deposer, fauxReseau, ligne, nouvelEnv, programmer } from './outils.mjs';

const LIMITE = 50;

const imageEtCarrouselDeDix = async (env) => {
  const date = dansMinutes(20);
  const image = await programmer(env, { type: 'image', date_prevue: date });
  const medias = [];
  for (let i = 0; i < 10; i++) medias.push(await deposer(env, JPEG, `${i}.jpg`));
  env.DB.base.prepare("INSERT INTO comptes (marque, reseau, id_meta, libelle) VALUES ('autre-marque', 'instagram', ?, 'Autre marque Instagram')").run(IG);
  const carrousel = await programmer(env, { marque: 'autre-marque', type: 'carrousel', medias, date_prevue: date });
  return { date, posts: [image, carrousel] };
};

test('image et carrousel de 10 dus ensemble : chaque passage sous 50 sous-requêtes, les deux publiés avec permalien', async () => {
  const env = nouvelEnv();
  const reseau = fauxReseau(env);
  const { date, posts } = await imageEtCarrouselDeDix(env);
  const compteur = compterSousRequetes(env);
  for (const minutes of [1, 6, 11]) {
    compteur.remettre();
    await passerPublications(env, new Date(Date.parse(date) + minutes * MINUTE));
    assert.ok(compteur.total() <= LIMITE, `passage +${minutes} min : ${JSON.stringify(compteur.detail())}`);
  }
  for (const post of posts) {
    assert.equal(ligne(env, post.id).statut, 'publie');
    assert.ok(ligne(env, post.id).permalien);
  }
  assert.equal(appelsGraph(reseau, `POST ${IG}/media_publish`).length, 2);
});

test('preuve du relecteur : plafond de 50 qui lève une exception comme Cloudflare, aucun passage ne plante', async () => {
  const env = nouvelEnv();
  fauxReseau(env);
  const { date, posts } = await imageEtCarrouselDeDix(env);
  const compteur = compterSousRequetes(env, LIMITE);
  for (const minutes of [1, 6, 11]) {
    compteur.remettre();
    await passerPublications(env, new Date(Date.parse(date) + minutes * MINUTE));
  }
  assert.deepEqual(posts.map((p) => [ligne(env, p.id).statut, ligne(env, p.id).tentatives]), [['publie', 0], ['publie', 0]]);
});

test('dix vidéos et reels Facebook dus ensemble : sous 50 à chaque passage, tous publiés une fois', async () => {
  const env = nouvelEnv();
  const reseau = fauxReseau(env);
  env.DB.base.prepare("UPDATE comptes SET plafond_jour = 20 WHERE reseau = 'facebook'").run();
  const date = dansMinutes(20);
  const posts = [];
  for (let i = 0; i < 10; i++) posts.push(await programmer(env, { reseau: 'facebook', type: i % 2 ? 'reel' : 'video', date_prevue: date }));
  const compteur = compterSousRequetes(env, LIMITE);
  for (let passage = 0; passage < 8; passage++) {
    compteur.remettre();
    await passerPublications(env, new Date(Date.parse(date) + (1 + 5 * passage) * MINUTE));
  }
  assert.deepEqual(posts.map((p) => ligne(env, p.id).statut), Array(10).fill('publie'));
  assert.equal(appelsGraph(reseau, `POST ${PAGE}/videos`).length, 5);
  assert.equal(appelsGraph(reseau, `POST ${PAGE}/video_reels`).filter((a) => a.params.upload_phase === 'finish').length, 5);
});

test('lundi : 50 posts à relever et 60 médias orphelins, chaque passage sous 50, tout relevé et purgé', async () => {
  const env = nouvelEnv();
  const reseau = fauxReseau(env);
  const inserer = env.DB.base.prepare(`INSERT INTO posts (id, marque, reseau, type, medias, date_prevue, statut, id_publie, accord, accord_le, cree_le, publie_le)
    VALUES (?, 'ma-marque', ?, ?, '[]', '2026-11-20T08:00:00.000Z', 'publie', ?, 'ok', 'x', 'x', '2026-11-20T08:00:00.000Z')`);
  for (let i = 0; i < 40; i++) inserer.run(`ig${i}`, 'instagram', 'reel', `179${i}`);
  for (let i = 0; i < 10; i++) inserer.run(`fb${i}`, 'facebook', 'photo', `${PAGE}_${i}`);
  for (let i = 0; i < 60; i++) env.MEDIAS.objets.get(await deposer(env, JPEG, `${i}.jpg`)).uploaded = new Date(Date.UTC(2026, 10, 20));
  const compteur = compterSousRequetes(env, LIMITE);
  for (const minutes of [0, 10, 20]) {
    compteur.remettre();
    const attentes = [];
    await worker.scheduled({ cron: CRON_MESURES, scheduledTime: Date.UTC(2026, 10, 30, 6, minutes) }, env, { waitUntil: (p) => attentes.push(p) });
    await Promise.all(attentes);
    assert.ok(compteur.total() <= LIMITE, `passage de 6 h ${minutes} : ${JSON.stringify(compteur.detail())}`);
  }
  assert.equal(env.DB.base.prepare('SELECT count(DISTINCT post_id) AS n FROM mesures').get().n, 50);
  assert.equal(env.MEDIAS.objets.size, 0);
  assert.equal(appelsGraph(reseau, 'GET me/accounts').length <= 2, true);
});
