import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../worker.js';
import { CRON_MESURES } from '../lib/mesures.js';
import { passerPublications } from '../lib/publication.js';
import { ADRESSE, IG, JPEG, MINUTE, MP4, PAGE, appeler, appelsGraph, deposer, fauxReseau, lireMedia, ligne, nouvelEnv, programmer } from './outils.mjs';

let env;
let reseau;
beforeEach(() => {
  env = nouvelEnv();
  reseau = fauxReseau(env);
});

const apres = (post, minutes) => new Date(Date.parse(post.date_prevue) + minutes * MINUTE);
const journal = (evenement) => env.DB.base.prepare('SELECT * FROM journal WHERE evenement = ? ORDER BY id').all(evenement);

test('reel Instagram : conteneur, IN_PROGRESS au premier passage, FINISHED au second, publication et permalien', async () => {
  const post = await programmer(env, { type: 'reel' });
  const [cle] = post.medias;

  await passerPublications(env, apres(post, -1));
  assert.equal(reseau.appels.length, 0, 'rien avant l\'heure');

  await passerPublications(env, apres(post, 1));
  const [creation] = appelsGraph(reseau, `POST ${IG}/media`);
  assert.deepEqual(creation.params, { media_type: 'REELS', video_url: `${ADRESSE}/m/${cle}`, caption: 'Une légende #mamarque', share_to_feed: 'true', access_token: 'jeton-systeme' });
  assert.deepEqual(reseau.mediasLus, [{ adresse: `${ADRESSE}/m/${cle}`, statut: 200 }]);
  assert.equal(ligne(env, post.id).statut, 'en_cours');
  assert.equal(appelsGraph(reseau, /media_publish/).length, 0);

  await passerPublications(env, apres(post, 6));
  assert.equal(appelsGraph(reseau, `POST ${IG}/media`).length, 1, 'le conteneur n\'est pas recréé');
  const limite = appelsGraph(reseau, `GET ${IG}/content_publishing_limit`);
  const [publication] = appelsGraph(reseau, `POST ${IG}/media_publish`);
  assert.equal(limite.length, 1);
  assert.ok(reseau.appels.indexOf(limite[0]) < reseau.appels.indexOf(publication), 'quota lu avant de publier');
  assert.equal(publication.params.creation_id, JSON.parse(ligne(env, post.id).id_conteneurs).conteneur);

  const fini = ligne(env, post.id);
  assert.equal(fini.statut, 'publie');
  assert.match(fini.id_publie, /^1790\d+$/);
  assert.equal(fini.permalien, `https://www.instagram.com/reel/${fini.id_publie}/`);
  assert.ok(fini.publie_le);
  assert.equal((await lireMedia(env, `${ADRESSE}/m/${cle}`)).statut, 404, 'média plus servi une fois publié');
  assert.equal(env.MEDIAS.objets.has(cle), false, 'fichier supprimé de R2');

  const avant = reseau.appels.length;
  await passerPublications(env, apres(post, 11));
  assert.equal(reseau.appels.length, avant, 'un post publié ne repart pas');
});

test('carrousel Instagram : enfants d\'abord, parent ensuite, puis publication du parent', async () => {
  const medias = [await deposer(env, JPEG, 'a.jpg'), await deposer(env, MP4, 'b.mp4'), await deposer(env, JPEG, 'c.jpg')];
  const post = await programmer(env, { type: 'carrousel', medias, legende: 'Trois vues' });

  await passerPublications(env, apres(post, 1));
  const creations = appelsGraph(reseau, `POST ${IG}/media`);
  assert.equal(creations.length, 4);
  assert.deepEqual(creations.slice(0, 3).map((c) => c.params.is_carousel_item), ['true', 'true', 'true']);
  assert.deepEqual(creations.map((c) => c.params.caption), [undefined, undefined, undefined, 'Trois vues']);
  assert.equal(creations[0].params.image_url, `${ADRESSE}/m/${medias[0]}`);
  assert.deepEqual([creations[1].params.media_type, creations[1].params.video_url], ['VIDEO', `${ADRESSE}/m/${medias[1]}`]);
  const parent = creations[3];
  assert.equal(parent.params.media_type, 'CAROUSEL');
  const enfants = JSON.parse(ligne(env, post.id).id_conteneurs).enfants;
  assert.equal(parent.params.children, enfants.join(','));
  const [publication] = appelsGraph(reseau, `POST ${IG}/media_publish`);
  assert.equal(publication.params.creation_id, JSON.parse(ligne(env, post.id).id_conteneurs).conteneur);
  assert.equal(ligne(env, post.id).statut, 'publie');
});

test('carrousel avec une vidéo encore en traitement : le parent attend le passage suivant', async () => {
  reseau.sequences.video = ['IN_PROGRESS', 'FINISHED'];
  const medias = [await deposer(env, JPEG, 'a.jpg'), await deposer(env, MP4, 'b.mp4')];
  const post = await programmer(env, { type: 'carrousel', medias });

  await passerPublications(env, apres(post, 1));
  assert.equal(appelsGraph(reseau, `POST ${IG}/media`).length, 2);
  assert.equal(ligne(env, post.id).statut, 'en_cours');

  await passerPublications(env, apres(post, 6));
  assert.equal(appelsGraph(reseau, `POST ${IG}/media`).length, 3);
  assert.equal(ligne(env, post.id).statut, 'publie');
});

test('story Instagram : image ou vidéo, sans légende', async () => {
  const video = await programmer(env, { type: 'story', legende: '', medias: [await deposer(env, MP4, 's.mp4')] });
  await passerPublications(env, apres(video, 1));
  const [creation] = appelsGraph(reseau, `POST ${IG}/media`);
  assert.equal(creation.params.media_type, 'STORIES');
  assert.ok(creation.params.video_url);
  assert.equal(creation.params.caption, undefined);
  assert.equal(ligne(env, video.id).statut, 'publie');
});

test('photo de page Facebook : jeton de page, url, légende, permalien', async () => {
  const post = await programmer(env, { reseau: 'facebook', type: 'photo', legende: 'Nouvelle réalisation' });
  await passerPublications(env, apres(post, 1));
  assert.equal(appelsGraph(reseau, 'GET me/accounts').length, 1);
  const [photo] = appelsGraph(reseau, `POST ${PAGE}/photos`);
  assert.deepEqual(photo.params, { url: `${ADRESSE}/m/${post.medias[0]}`, caption: 'Nouvelle réalisation', access_token: 'jeton-page' });
  const fini = ligne(env, post.id);
  assert.equal(fini.statut, 'publie');
  assert.match(fini.id_publie, new RegExp(`^${PAGE}_\\d+$`));
  assert.equal(fini.permalien, `https://www.facebook.com/${fini.id_publie}`);
});

test('reel de page Facebook : session, envoi par file_url, contrôle, fin en PUBLISHED', async () => {
  const post = await programmer(env, { reseau: 'facebook', type: 'reel', legende: 'Atelier' });
  await passerPublications(env, apres(post, 1));
  const [debut, fin] = appelsGraph(reseau, `POST ${PAGE}/video_reels`);
  assert.equal(debut.params.upload_phase, 'start');
  const [envoi] = reseau.appels.filter((a) => a.hote === 'rupload.facebook.com');
  assert.equal(envoi.entetes.file_url, `${ADRESSE}/m/${post.medias[0]}`);
  assert.deepEqual({ ...fin.params, video_id: undefined }, { upload_phase: 'finish', video_state: 'PUBLISHED', description: 'Atelier', access_token: 'jeton-page', video_id: undefined });
  const fini = ligne(env, post.id);
  assert.equal(fini.statut, 'publie');
  assert.equal(fini.permalien, `https://www.facebook.com/reel/${fini.id_publie}/`);
});

test('vidéo de page Facebook : file_url puis publication une fois l\'envoi terminé', async () => {
  const post = await programmer(env, { reseau: 'facebook', type: 'video', legende: 'Film' });
  await passerPublications(env, apres(post, 1));
  const [video] = appelsGraph(reseau, `POST ${PAGE}/videos`);
  assert.deepEqual(video.params, { file_url: `${ADRESSE}/m/${post.medias[0]}`, description: 'Film', access_token: 'jeton-page' });
  assert.equal(ligne(env, post.id).statut, 'publie');
});

test('échec répété : 4 tentatives, statut echec, une seule alerte Telegram', async () => {
  reseau.pannes.publication = 99;
  const post = await programmer(env, { type: 'image' });

  await passerPublications(env, apres(post, 1));
  assert.deepEqual([ligne(env, post.id).statut, ligne(env, post.id).tentatives], ['en_cours', 1]);
  assert.match(ligne(env, post.id).erreur, /Panne simulée/);
  await passerPublications(env, apres(post, 6));
  await passerPublications(env, apres(post, 21));
  assert.deepEqual([ligne(env, post.id).statut, ligne(env, post.id).tentatives], ['en_cours', 3]);
  assert.equal(reseau.telegram.length, 0);
  await passerPublications(env, apres(post, 81));
  assert.deepEqual([ligne(env, post.id).statut, ligne(env, post.id).tentatives], ['echec', 4]);
  assert.equal(appelsGraph(reseau, `POST ${IG}/media`).length, 1, 'le conteneur valide est gardé entre deux essais');
  assert.equal(reseau.telegram.length, 1);
  assert.match(reseau.telegram[0], new RegExp(`^Publication réseaux : .*${post.id}.*échec.*Panne simulée`));

  const appels = reseau.appels.length;
  await passerPublications(env, apres(post, 90));
  await passerPublications(env, apres(post, 300));
  assert.equal(reseau.telegram.length, 1, 'pas de deuxième message pour le même post');
  assert.equal(reseau.appels.length, appels);
});

test('conteneur en erreur chez Meta : recréé au passage suivant', async () => {
  reseau.sequences.reel = ['ERROR'];
  const post = await programmer(env, { type: 'reel' });
  await passerPublications(env, apres(post, 1));
  assert.deepEqual([ligne(env, post.id).tentatives, ligne(env, post.id).id_conteneurs], [1, null]);
  assert.match(ligne(env, post.id).erreur, /ERROR/);
  reseau.sequences.reel = ['FINISHED'];
  await passerPublications(env, apres(post, 6));
  assert.equal(appelsGraph(reseau, `POST ${IG}/media`).length, 2);
  assert.equal(ligne(env, post.id).statut, 'publie');
});

test('quota Instagram atteint : on attend sans brûler de tentative', async () => {
  reseau.quota.quota_usage = 50;
  const post = await programmer(env, { type: 'image' });
  await passerPublications(env, apres(post, 1));
  assert.equal(appelsGraph(reseau, /media_publish/).length, 0);
  assert.deepEqual([ligne(env, post.id).statut, ligne(env, post.id).tentatives], ['en_cours', 0]);
  assert.equal(journal('quota_atteint').length, 1);
  reseau.quota.quota_usage = 49;
  await passerPublications(env, apres(post, 6));
  assert.equal(ligne(env, post.id).statut, 'publie');
});

test('plus de 30 minutes de retard : une alerte, une seule', async () => {
  reseau.sequences.reel = ['IN_PROGRESS'];
  const post = await programmer(env, { type: 'reel' });
  await passerPublications(env, apres(post, 1));
  await passerPublications(env, apres(post, 29));
  assert.equal(reseau.telegram.length, 0);
  await passerPublications(env, apres(post, 31));
  assert.equal(reseau.telegram.length, 1);
  assert.match(reseau.telegram[0], new RegExp(`${post.id}.*retard`));
  await passerPublications(env, apres(post, 36));
  assert.equal(reseau.telegram.length, 1);
});

test('post modifié en base sans accord : jamais publié, passé en échec, alerte', async () => {
  const post = await programmer(env, { type: 'image' });
  const vide = await programmer(env, { reseau: 'facebook', type: 'photo' });
  env.DB.base.exec('PRAGMA ignore_check_constraints = ON');
  env.DB.base.prepare("UPDATE posts SET accord = '   ' WHERE id = ?").run(post.id);
  env.DB.base.prepare("UPDATE posts SET accord = '' WHERE id = ?").run(vide.id);
  env.DB.base.exec('PRAGMA ignore_check_constraints = OFF');

  await passerPublications(env, apres(post, 1));
  assert.equal(reseau.appels.length, 0, 'aucun appel à Meta');
  for (const id of [post.id, vide.id]) {
    assert.equal(ligne(env, id).statut, 'echec');
    assert.match(ligne(env, id).erreur, /[Aa]ccord/);
  }
  assert.equal(reseau.telegram.length, 2);
  assert.equal((await lireMedia(env, `${ADRESSE}/m/${post.medias[0]}`)).statut, 404);
});

test('post annulé pendant le traitement d\'une vidéo : pas de publication', async () => {
  const post = await programmer(env, { type: 'reel' });
  await passerPublications(env, apres(post, 1));
  await appeler(env, 'POST', `/api/posts/${post.id}/annuler`);
  await passerPublications(env, apres(post, 6));
  assert.equal(appelsGraph(reseau, /media_publish/).length, 0);
  assert.equal(ligne(env, post.id).statut, 'annule');
});

test('essai Instagram : conteneur créé et statut lu, rien publié, post inchangé, journal écrit', async () => {
  const post = await programmer(env, { type: 'reel' });
  const { statut, donnees } = await appeler(env, 'POST', `/api/posts/${post.id}/essai`);
  assert.equal(statut, 200);
  assert.equal(donnees.ok, true);
  assert.equal(donnees.compte, 'mamarque');
  assert.deepEqual(donnees.quota, { utilise: 0, total: 50 });
  assert.equal(donnees.conteneurs[0].statut, 'IN_PROGRESS');
  assert.equal(appelsGraph(reseau, `POST ${IG}/media`).length, 1);
  assert.equal(appelsGraph(reseau, /media_publish/).length, 0);
  const apresEssai = ligne(env, post.id);
  assert.deepEqual([apresEssai.statut, apresEssai.tentatives, apresEssai.id_conteneurs, apresEssai.id_publie], ['programme', 0, null, null]);
  assert.equal(journal('essai').length, 1);
  assert.equal(JSON.parse(journal('essai')[0].detail).ok, true);
});

test('essai d\'un carrousel et essai Facebook : rien publié', async () => {
  const carrousel = await programmer(env, { type: 'carrousel', medias: [await deposer(env, JPEG, 'a.jpg'), await deposer(env, JPEG, 'b.jpg')] });
  const photo = await programmer(env, { reseau: 'facebook', type: 'photo' });
  const reel = await programmer(env, { reseau: 'facebook', type: 'reel' });
  assert.equal((await appeler(env, 'POST', `/api/posts/${carrousel.id}/essai`)).donnees.conteneurs.length, 3);
  for (const post of [photo, reel]) {
    const { donnees } = await appeler(env, 'POST', `/api/posts/${post.id}/essai`);
    assert.deepEqual(donnees, { ok: true, reseau: 'facebook', page: 'Ma marque', jeton_de_page: true, publie: false });
  }
  assert.equal(appelsGraph(reseau, /media_publish|photos|videos|video_reels/).length, 0);
  assert.equal(reseau.appels.filter((a) => a.hote === 'rupload.facebook.com').length, 0);
});

test('essai qui échoue chez Meta : erreur rendue et journalisée, statut inchangé', async () => {
  reseau.pannes.media = 1;
  const post = await programmer(env, { type: 'image' });
  const { donnees } = await appeler(env, 'POST', `/api/posts/${post.id}/essai`);
  assert.equal(donnees.ok, false);
  assert.match(donnees.erreur, /Panne simulée/);
  assert.equal(ligne(env, post.id).statut, 'programme');
  assert.equal(JSON.parse(journal('essai')[0].detail).ok, false);
  await appeler(env, 'POST', `/api/posts/${post.id}/annuler`);
  assert.equal((await appeler(env, 'POST', `/api/posts/${post.id}/essai`)).statut, 409);
});

test('crons : publication toutes les 5 minutes, mesures le lundi, mêmes expressions que wrangler.toml', async () => {
  const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
  assert.match(toml, /crons = \["\*\/5 \* \* \* \*", "(.+)"\]/);
  assert.equal(toml.match(/crons = \["\*\/5 \* \* \* \*", "(.+)"\]/)[1], CRON_MESURES);
  assert.match(CRON_MESURES, /MON$/);

  const post = await programmer(env, { type: 'image' });
  const attentes = [];
  await worker.scheduled({ cron: '*/5 * * * *', scheduledTime: apres(post, 1).getTime() }, env, { waitUntil: (p) => attentes.push(p) });
  await Promise.all(attentes);
  assert.equal(ligne(env, post.id).statut, 'publie');
});
