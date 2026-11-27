import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker.js';
import { purgerOrphelins } from '../lib/base.js';
import { CRON_MESURES } from '../lib/mesures.js';
import { passerPublications } from '../lib/publication.js';
import { ADRESSE, IG, MINUTE, PAGE, VIDEO_ENVOI_INTERROMPU, VIDEO_ENVOYEE, appeler, appelsGraph, fauxReseau, lireMedia, ligne, nouvelEnv, programmer } from './outils.mjs';

let env;
let reseau;
beforeEach(() => {
  env = nouvelEnv();
  reseau = fauxReseau(env);
});

const apres = (post, minutes) => new Date(Date.parse(post.date_prevue) + minutes * MINUTE);
const journal = (evenement) => env.DB.base.prepare('SELECT * FROM journal WHERE evenement = ? ORDER BY id').all(evenement);
const messages = (motif) => reseau.telegram.filter((m) => motif.test(m));

test('deux passages simultanés : chaque post publié une seule fois', async () => {
  const photo = await programmer(env, { reseau: 'facebook', type: 'photo' });
  const image = await programmer(env, { type: 'image' });
  const instant = apres(image, 1);
  await Promise.all([passerPublications(env, instant), passerPublications(env, instant)]);
  assert.equal(appelsGraph(reseau, `POST ${PAGE}/photos`).length, 1);
  assert.equal(appelsGraph(reseau, `POST ${IG}/media`).length, 1);
  assert.equal(appelsGraph(reseau, `POST ${IG}/media_publish`).length, 1);
  for (const post of [photo, image]) assert.deepEqual([ligne(env, post.id).statut, ligne(env, post.id).verrou_jusqua], ['publie', null]);
});

test('verrou laissé par un passage tué : le post attend 15 minutes puis repart', async () => {
  const post = await programmer(env, { type: 'image' });
  env.DB.base.prepare('UPDATE posts SET verrou_jusqua = ? WHERE id = ?').run(apres(post, 15).toISOString(), post.id);
  await passerPublications(env, apres(post, 1));
  assert.equal(reseau.appels.length, 0);
  await passerPublications(env, apres(post, 16));
  assert.equal(ligne(env, post.id).statut, 'publie');
});

test('délai dépassé sur /photos alors que Meta a publié : pas de second envoi, échec et alerte « vérifier la page »', async () => {
  reseau.delaisDepasses.photos = 1;
  const post = await programmer(env, { reseau: 'facebook', type: 'photo' });
  await passerPublications(env, apres(post, 1));
  assert.equal(ligne(env, post.id).statut, 'en_cours');
  assert.ok(ligne(env, post.id).envoi_tente_le);
  await passerPublications(env, apres(post, 6));
  assert.equal(appelsGraph(reseau, `POST ${PAGE}/photos`).length, 1);
  assert.equal(ligne(env, post.id).statut, 'echec');
  assert.match(ligne(env, post.id).erreur, /[Vv]érifie[rz]? la page Facebook/);
  assert.equal(messages(/échec.*page Facebook/).length, 1);
});

const ERREURS_PASSAGERES = [
  ['code 1, erreur inconnue', { code: 1 }],
  ['code 2, service indisponible', { code: 2 }],
  ['code 341, limite ou panne', { code: 341 }],
  ['code -1, erreur serveur Instagram', { code: -1 }],
  ['code -2, délai Instagram', { code: -2 }],
  ['is_transient', { code: 4, is_transient: true }],
  ['réponse HTTP 500', { code: 100, statut: 500 }],
];

for (const [nom, erreur] of ERREURS_PASSAGERES) {
  test(`erreur passagère de Meta (${nom}) sur /photos alors que Meta a publié : pas de second envoi, échec et alerte « vérifier la page »`, async () => {
    reseau.erreursSimulees.push({ etape: 'photos', apresEffet: true, ...erreur });
    const post = await programmer(env, { reseau: 'facebook', type: 'photo' });
    await passerPublications(env, apres(post, 1));
    assert.ok(ligne(env, post.id).envoi_tente_le);
    await passerPublications(env, apres(post, 6));
    assert.equal(appelsGraph(reseau, `POST ${PAGE}/photos`).length, 1);
    assert.equal(ligne(env, post.id).statut, 'echec');
    assert.match(ligne(env, post.id).erreur, /[Vv]érifie[rz]? la page Facebook/);
    assert.equal(messages(/échec.*page Facebook/).length, 1);
  });
}

test('erreur passagère de Meta sur /videos alors que Meta a publié : pas de second envoi', async () => {
  reseau.erreursSimulees.push({ etape: 'videos', apresEffet: true, code: 2, is_transient: true, statut: 500 });
  const post = await programmer(env, { reseau: 'facebook', type: 'video' });
  await passerPublications(env, apres(post, 1));
  await passerPublications(env, apres(post, 6));
  assert.equal(appelsGraph(reseau, `POST ${PAGE}/videos`).length, 1);
  assert.equal(ligne(env, post.id).statut, 'echec');
});

test('erreur passagère de Meta sur la fin d\'un reel Facebook déjà publié : pas de seconde fin', async () => {
  reseau.erreursSimulees.push({ etape: 'finish', apresEffet: true, code: 2, is_transient: true });
  const post = await programmer(env, { reseau: 'facebook', type: 'reel' });
  await passerPublications(env, apres(post, 1));
  await passerPublications(env, apres(post, 6));
  assert.equal(appelsGraph(reseau, `POST ${PAGE}/video_reels`).filter((a) => a.params.upload_phase === 'finish').length, 1);
  assert.equal(ligne(env, post.id).statut, 'publie');
});

for (const [nom, erreur] of [['code 2', { code: 2 }], ['code -1', { code: -1 }], ['is_transient', { code: 4, is_transient: true }]]) {
  test(`erreur passagère de Meta (${nom}) sur media_publish alors que Meta a publié : pas de seconde publication, id et permalien retrouvés`, async () => {
    reseau.erreursSimulees.push({ etape: 'media_publish', apresEffet: true, ...erreur });
    const post = await programmer(env, { type: 'image' });
    await passerPublications(env, apres(post, 1));
    assert.equal(ligne(env, post.id).statut, 'en_cours');
    await passerPublications(env, apres(post, 6));
    assert.equal(appelsGraph(reseau, `POST ${IG}/media_publish`).length, 1);
    const fin = ligne(env, post.id);
    assert.equal(fin.statut, 'publie');
    assert.equal(fin.id_publie, reseau.publies[0].id);
    assert.equal(fin.permalien, reseau.publies[0].permalink);
  });
}

for (const [nom, erreur] of [['code 100, paramètre invalide', { code: 100 }], ['code 4, trop d\'appels', { code: 4 }]]) {
  test(`refus net de Meta (${nom}) sur /photos : le nouvel envoi est permis`, async () => {
    reseau.erreursSimulees.push({ etape: 'photos', ...erreur });
    const post = await programmer(env, { reseau: 'facebook', type: 'photo' });
    await passerPublications(env, apres(post, 1));
    assert.equal(ligne(env, post.id).envoi_tente_le, null);
    await passerPublications(env, apres(post, 6));
    assert.equal(appelsGraph(reseau, `POST ${PAGE}/photos`).length, 2);
    assert.equal(ligne(env, post.id).statut, 'publie');
  });
}

test('délai dépassé sur /videos : pas de second envoi', async () => {
  reseau.delaisDepasses.videos = 1;
  const post = await programmer(env, { reseau: 'facebook', type: 'video' });
  await passerPublications(env, apres(post, 1));
  await passerPublications(env, apres(post, 6));
  assert.equal(appelsGraph(reseau, `POST ${PAGE}/videos`).length, 1);
  assert.equal(ligne(env, post.id).statut, 'echec');
});

test('délai dépassé sur la fin d\'un reel Facebook déjà publié par Meta : pas de seconde fin', async () => {
  reseau.delaisDepasses.finish = 1;
  const post = await programmer(env, { reseau: 'facebook', type: 'reel' });
  await passerPublications(env, apres(post, 1));
  assert.equal(ligne(env, post.id).statut, 'en_cours');
  await passerPublications(env, apres(post, 6));
  assert.equal(appelsGraph(reseau, `POST ${PAGE}/video_reels`).filter((a) => a.params.upload_phase === 'finish').length, 1);
  assert.equal(ligne(env, post.id).statut, 'publie');
});

test('délai dépassé sur media_publish alors que Meta a publié : pas de seconde publication, id et permalien retrouvés', async () => {
  reseau.delaisDepasses.media_publish = 1;
  const post = await programmer(env, { type: 'image', legende: 'Légende unique 42' });
  await passerPublications(env, apres(post, 1));
  assert.equal(ligne(env, post.id).statut, 'en_cours');
  await passerPublications(env, apres(post, 6));
  assert.equal(appelsGraph(reseau, `POST ${IG}/media_publish`).length, 1);
  const fini = ligne(env, post.id);
  assert.equal(fini.statut, 'publie');
  assert.equal(fini.id_publie, reseau.publies[0].id);
  assert.equal(fini.permalien, reseau.publies[0].permalink);
});

test('panne Meta de 15 minutes : le post passe au troisième essai', async () => {
  reseau.pannes.publication = 2;
  const post = await programmer(env, { type: 'image' });
  for (const minutes of [1, 6, 21]) await passerPublications(env, apres(post, minutes));
  assert.deepEqual([ligne(env, post.id).statut, ligne(env, post.id).tentatives], ['publie', 2]);
});

test('pannes répétées : 4 essais espacés de 5, 15 puis 60 minutes, puis échec ; médias gardés 7 jours', async () => {
  reseau.pannes.publication = 99;
  const post = await programmer(env, { type: 'image' });
  const [cle] = post.medias;
  const essais = () => appelsGraph(reseau, `POST ${IG}/media_publish`).length;
  const attendus = [[1, 1], [5, 1], [6, 2], [20, 2], [21, 3], [80, 3], [81, 4], [200, 4]];
  for (const [minutes, nombre] of attendus) {
    await passerPublications(env, apres(post, minutes));
    assert.equal(essais(), nombre, `à +${minutes} min`);
  }
  const fini = ligne(env, post.id);
  assert.deepEqual([fini.statut, fini.tentatives], ['echec', 4]);
  assert.equal(messages(/échec/).length, 1);
  assert.equal(messages(/retard/).length, 1);
  assert.equal((await lireMedia(env, `${ADRESSE}/m/${cle}`)).statut, 404);

  env.MEDIAS.objets.get(cle).uploaded = new Date(0);
  const echoue = Date.parse(fini.echoue_le);
  await purgerOrphelins(env, new Date(echoue + 6 * 86_400_000));
  assert.ok(env.MEDIAS.objets.has(cle), 'gardé 6 jours après l\'échec');
  await purgerOrphelins(env, new Date(echoue + 8 * 86_400_000));
  assert.equal(env.MEDIAS.objets.has(cle), false, 'effacé après 7 jours');
});

test('erreur après la publication (permalien) : reste publié, ni tentative ni alerte', async () => {
  reseau.pannes.permalien = 1;
  const post = await programmer(env, { type: 'image' });
  await passerPublications(env, apres(post, 1));
  const fini = ligne(env, post.id);
  assert.deepEqual([fini.statut, fini.tentatives, fini.permalien], ['publie', 0, null]);
  assert.equal(journal('tentative_ratee').length + journal('echec').length, 0);
  assert.equal(journal('erreur_apres_publication').length, 1);
  await passerPublications(env, apres(post, 40));
  assert.equal(reseau.telegram.length, 0);
});

test('annulé juste avant media_publish : rien n\'est publié', async () => {
  const post = await programmer(env, { type: 'image' });
  reseau.avant.quota = () => appeler(env, 'POST', `/api/posts/${post.id}/annuler`);
  await passerPublications(env, apres(post, 1));
  assert.equal(appelsGraph(reseau, `POST ${IG}/media_publish`).length, 0);
  assert.equal(ligne(env, post.id).statut, 'annule');
});

test('reel Facebook annulé pendant le contrôle de l\'envoi : pas de fin de publication', async () => {
  const post = await programmer(env, { reseau: 'facebook', type: 'reel' });
  reseau.avant.statutVideo = () => appeler(env, 'POST', `/api/posts/${post.id}/annuler`);
  await passerPublications(env, apres(post, 1));
  assert.equal(appelsGraph(reseau, `POST ${PAGE}/video_reels`).filter((a) => a.params.upload_phase === 'finish').length, 0);
  assert.equal(ligne(env, post.id).statut, 'annule');
});

test('reel Facebook : envoi encore en cours (exemple « envoi interrompu » de la doc), fin au passage suivant', async () => {
  reseau.sequenceVideo = [VIDEO_ENVOI_INTERROMPU, VIDEO_ENVOYEE];
  const post = await programmer(env, { reseau: 'facebook', type: 'reel' });
  const fins = () => appelsGraph(reseau, `POST ${PAGE}/video_reels`).filter((a) => a.params.upload_phase === 'finish').length;
  await passerPublications(env, apres(post, 1));
  assert.deepEqual([fins(), ligne(env, post.id).statut, ligne(env, post.id).tentatives], [0, 'en_cours', 0]);
  await passerPublications(env, apres(post, 6));
  assert.deepEqual([fins(), ligne(env, post.id).statut], [1, 'publie']);
});

test('statut d\'envoi écrit « completed » (table de la doc) aussi reconnu', async () => {
  reseau.sequenceVideo = [{ ...VIDEO_ENVOYEE, uploading_phase: { status: 'completed' } }];
  const post = await programmer(env, { reseau: 'facebook', type: 'reel' });
  await passerPublications(env, apres(post, 1));
  assert.equal(ligne(env, post.id).statut, 'publie');
});

for (const [nom, rate] of [
  ['envoi en erreur', { video_status: 'error', uploading_phase: { status: 'error' }, processing_phase: { status: 'not_started' }, publishing_phase: { status: 'not_started' } }],
  ['traitement en erreur', { ...VIDEO_ENVOYEE, processing_phase: { status: 'error' } }],
]) {
  for (const type of ['reel', 'video']) {
    test(`${type} Facebook, ${nom} chez Meta : rien de publié, tentative comptée, renvoi au passage suivant`, async () => {
      reseau.sequenceVideo = [rate];
      const post = await programmer(env, { reseau: 'facebook', type });
      await passerPublications(env, apres(post, 1));
      const apresPremier = ligne(env, post.id);
      assert.deepEqual([apresPremier.statut, apresPremier.tentatives, apresPremier.id_conteneurs, apresPremier.envoi_tente_le, apresPremier.id_publie], ['en_cours', 1, null, null, null]);
      assert.equal(appelsGraph(reseau, `POST ${PAGE}/video_reels`).filter((a) => a.params.upload_phase === 'finish').length, 0);
      reseau.sequenceVideo = [VIDEO_ENVOYEE];
      await passerPublications(env, apres(post, 6));
      assert.equal(ligne(env, post.id).statut, 'publie');
    });
  }
}

test('passage qui plante : alerte Telegram, une par heure au plus', async () => {
  const prepare = env.DB.prepare;
  env.DB.prepare = (sql) => {
    if (sql.includes('date_prevue <=')) throw new Error('requête impossible');
    return prepare(sql);
  };
  const debut = Date.UTC(2026, 11, 1, 10, 2);
  for (const [minutes, alertes] of [[0, 1], [5, 1], [55, 1], [61, 2]]) {
    await assert.rejects(passerPublications(env, new Date(debut + minutes * MINUTE)), /requête impossible/);
    assert.equal(messages(/plant.*requête impossible/).length, alertes, `à +${minutes} min`);
  }
});

test('base entièrement indisponible : alerte au premier passage de chaque heure seulement', async () => {
  env.DB.prepare = () => {
    throw new Error('D1 indisponible');
  };
  for (const [heure, minute, alertes] of [[10, 2, 1], [10, 7, 1], [10, 57, 1], [11, 2, 2]]) {
    await assert.rejects(passerPublications(env, new Date(Date.UTC(2026, 11, 1, heure, minute))));
    assert.equal(messages(/plant/).length, alertes, `${heure} h ${minute}`);
  }
});

test('passage du lundi qui plante : alerte aussi', async () => {
  env.DB.prepare = () => {
    throw new Error('D1 indisponible');
  };
  const attentes = [];
  await worker.scheduled({ cron: CRON_MESURES, scheduledTime: Date.UTC(2026, 10, 30, 6, 0) }, env, { waitUntil: (p) => attentes.push(p) });
  await assert.rejects(Promise.all(attentes));
  assert.equal(messages(/lundi.*plant/).length, 1);
});
