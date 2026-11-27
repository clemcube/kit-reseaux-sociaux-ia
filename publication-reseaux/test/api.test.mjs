import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { nouvelId } from '../lib/crypto.js';
import { jourParis, parisVersUtc } from '../lib/heure.js';
import { ADRESSE, JPEG, MP4, PNG, appeler, dansMinutes, deposer, fauxReseau, lireMedia, ligne, nouvelEnv, programmer } from './outils.mjs';

let env;
beforeEach(() => {
  env = nouvelEnv();
  fauxReseau(env);
});

const nombrePosts = () => env.DB.base.prepare('SELECT count(*) AS n FROM posts').get().n;

test('sans jeton, avec un mauvais jeton ou sans jeton configuré : refus', async () => {
  assert.equal((await appeler(env, 'GET', '/api/sante', { jeton: null })).statut, 401);
  assert.equal((await appeler(env, 'GET', '/api/sante', { jeton: 'jeton-admin-de-tesT' })).statut, 401);
  assert.equal((await appeler(env, 'POST', '/api/posts', { jeton: 'faux', corps: { accord: 'ok' } })).statut, 401);
  assert.equal((await appeler(env, 'GET', '/api/inconnue', { jeton: null })).statut, 401);
  assert.equal((await appeler(env, 'GET', '/api/sante')).statut, 200);
  delete env.JETON_ADMIN;
  assert.equal((await appeler(env, 'GET', '/api/sante', { jeton: 'undefined' })).statut, 503);
});

test('dépôt de média : clé longue et aléatoire, type vérifié sur le contenu', async () => {
  const cle = await deposer(env, JPEG, 'photo.JPEG');
  assert.match(cle, /^[\w-]{43}\.jpg$/);
  assert.equal(env.MEDIAS.objets.get(cle).type, 'image/jpeg');
  assert.notEqual(await deposer(env, JPEG, 'photo.jpg'), cle);
  assert.match(await deposer(env, MP4, 'film.MOV'), /\.mov$/);

  const faux = await appeler(env, 'POST', '/api/medias?nom=video.mp4', { corps: PNG });
  assert.equal(faux.statut, 415);
  assert.match(faux.donnees.erreur, /ne correspond pas/);
  assert.equal((await appeler(env, 'POST', '/api/medias?nom=anim.gif', { corps: JPEG })).statut, 415);
  assert.equal((await appeler(env, 'POST', '/api/medias', { corps: JPEG })).statut, 415);
  const gros = new Uint8Array(8 * 1024 * 1024 + 1);
  gros.set(JPEG);
  assert.equal((await appeler(env, 'POST', '/api/medias?nom=grosse.jpg', { corps: gros })).statut, 413);
  assert.equal(env.MEDIAS.objets.size, 3);
});

test('création d\'un post : statut programme, accord et date de l\'accord gardés', async () => {
  const post = await programmer(env);
  const enBase = ligne(env, post.id);
  assert.equal(enBase.statut, 'programme');
  assert.equal(enBase.accord, 'ok du gérant le 27/11 à 22 h');
  assert.ok(Date.now() - Date.parse(enBase.accord_le) < 5000);
  assert.equal(JSON.parse(enBase.medias).length, 1);
  assert.equal(env.DB.base.prepare("SELECT count(*) AS n FROM journal WHERE evenement = 'post_cree'").get().n, 1);
});

test('refus sans accord (absent, vide ou blanc)', async () => {
  for (const accord of [undefined, '', '   ', null, 12]) {
    await assert.rejects(programmer(env, { accord }), /400.*[Aa]ccord/);
  }
  assert.equal(nombrePosts(), 0);
});

test('refus si la date est à moins de 10 minutes ou illisible', async () => {
  await assert.rejects(programmer(env, { date_prevue: dansMinutes(9) }), /400.*10 minutes/);
  await assert.rejects(programmer(env, { date_prevue: dansMinutes(-60) }), /400.*10 minutes/);
  await assert.rejects(programmer(env, { date_prevue: '2026-12-01 07:30' }), /400.*UTC/);
  await programmer(env, { date_prevue: dansMinutes(11) });
});

test('refus si le compte n\'existe pas ou si le type ne va pas avec le réseau', async () => {
  await assert.rejects(programmer(env, { marque: 'autre-marque' }), /400.*Compte inconnu.*ma-marque/);
  await assert.rejects(programmer(env, { reseau: 'linkedin' }), /400.*Compte inconnu/);
  await assert.rejects(programmer(env, { type: 'photo' }), /400.*photo.*instagram/);
  await assert.rejects(programmer(env, { reseau: 'facebook', type: 'carrousel' }), /400.*carrousel.*facebook/);
});

test('médias contrôlés : nombre, format attendu par le réseau, existence', async () => {
  const png = await deposer(env, PNG, 'logo.png');
  const jpeg = await deposer(env, JPEG, 'photo.jpg');
  const video = await deposer(env, MP4, 'video.mp4');
  await assert.rejects(programmer(env, { type: 'image', medias: [png] }), /400.*JPEG/);
  await assert.rejects(programmer(env, { type: 'reel', medias: [jpeg] }), /400.*vidéo/);
  await assert.rejects(programmer(env, { type: 'carrousel', medias: [jpeg] }), /400.*2 à 10/);
  await assert.rejects(programmer(env, { type: 'carrousel', medias: Array(11).fill(jpeg) }), /400.*2 à 10/);
  await assert.rejects(programmer(env, { type: 'image', medias: ['A'.repeat(43) + '.jpg'] }), /400.*introuvable/);
  await assert.rejects(programmer(env, { type: 'image', medias: ['../secret.jpg'] }), /400.*introuvable/);
  await assert.rejects(programmer(env, { type: 'story', medias: [video], legende: 'texte' }), /400.*story/);
  await programmer(env, { type: 'story', medias: [video], legende: '' });
  await programmer(env, { reseau: 'facebook', type: 'photo', medias: [png] });
  await programmer(env, { type: 'carrousel', medias: [jpeg, video, jpeg] });
});

test('légende Instagram : 2 200 caractères, 5 hashtags et 20 mentions au plus', async () => {
  const hashtags = (nombre) => Array.from({ length: nombre }, (_, i) => `#mot${i}`).join(' ');
  await assert.rejects(programmer(env, { legende: 'a'.repeat(2201) }), /400.*2 200/);
  await assert.rejects(programmer(env, { legende: hashtags(6) }), /400.*5 hashtags/);
  await programmer(env, { legende: hashtags(5) });
  await assert.rejects(programmer(env, { legende: Array.from({ length: 21 }, (_, i) => `@compte${i}`).join(' ') }), /400.*mentions/);
  await programmer(env, { reseau: 'facebook', type: 'video', legende: 'a'.repeat(3000) });
});

const plafondEnJourDeParis = async (t, maintenant) => {
  t.mock.timers.enable({ apis: ['Date'], now: maintenant });
  const jour = jourParis(dansMinutes(2 * 24 * 60));
  const lendemain = jourParis(dansMinutes(3 * 24 * 60));
  const a = (heure) => parisVersUtc(`${jour} ${heure}`);
  await programmer(env, { date_prevue: a('08:00') });
  const second = await programmer(env, { date_prevue: a('17:00') });
  await assert.rejects(programmer(env, { date_prevue: a('23:30') }), /409.*[Pp]lafond.*2 par jour/);
  await programmer(env, { date_prevue: parisVersUtc(`${lendemain} 00:30`) });
  await programmer(env, { reseau: 'facebook', type: 'photo', date_prevue: a('09:00') });

  assert.equal((await appeler(env, 'POST', `/api/posts/${second.id}/annuler`)).statut, 200);
  await programmer(env, { date_prevue: a('19:00') });

  env.DB.base.prepare("UPDATE comptes SET plafond_jour = 3 WHERE reseau = 'instagram'").run();
  await programmer(env, { date_prevue: a('20:00') });
  await assert.rejects(programmer(env, { date_prevue: a('21:00') }), /409.*3 par jour/);
};

test('plafond quotidien : 2 par jour et par compte, compté en jour de Paris, configurable (heure d\'hiver)', (t) => plafondEnJourDeParis(t, Date.UTC(2026, 11, 1, 9)));
test('plafond quotidien en heure d\'été (horloge simulée au 15/06/2027)', (t) => plafondEnJourDeParis(t, Date.UTC(2027, 5, 15, 9)));

test('liste par statut et annulation', async () => {
  const a = await programmer(env);
  const b = await programmer(env, { reseau: 'facebook', type: 'photo' });
  assert.equal((await appeler(env, 'POST', `/api/posts/${a.id}/annuler`)).statut, 200);
  assert.equal(ligne(env, a.id).statut, 'annule');
  const encore = await appeler(env, 'POST', `/api/posts/${a.id}/annuler`);
  assert.equal(encore.statut, 409);
  assert.match(encore.donnees.erreur, /annule/);
  assert.equal((await appeler(env, 'POST', '/api/posts/inconnu/annuler')).statut, 404);

  const programmes = await appeler(env, 'GET', '/api/posts?statut=programme');
  assert.deepEqual(programmes.donnees.posts.map((p) => p.id), [b.id]);
  assert.equal(programmes.donnees.posts[0].medias.length, 1);
  assert.equal((await appeler(env, 'GET', '/api/posts')).donnees.posts.length, 2);
  assert.equal((await appeler(env, 'GET', '/api/posts?statut=supprime')).statut, 400);
});

test('/m/<clé> sert le média d\'un post programmé, refuse un média inconnu, orphelin ou d\'un post annulé', async () => {
  const post = await programmer(env, { type: 'image', medias: [await deposer(env, JPEG, 'photo.jpg')] });
  const [cle] = post.medias;
  const servi = await lireMedia(env, `${ADRESSE}/m/${cle}`);
  assert.equal(servi.statut, 200);
  assert.equal(servi.type, 'image/jpeg');
  assert.deepEqual(servi.octets, JPEG);

  const orphelin = await deposer(env, JPEG, 'seule.jpg');
  assert.equal((await lireMedia(env, `${ADRESSE}/m/${orphelin}`)).statut, 404);
  assert.equal((await lireMedia(env, `${ADRESSE}/m/${'B'.repeat(43)}.jpg`)).statut, 404);
  assert.equal((await lireMedia(env, `${ADRESSE}/m/x`)).statut, 404);

  await appeler(env, 'POST', `/api/posts/${post.id}/annuler`);
  assert.equal((await lireMedia(env, `${ADRESSE}/m/${cle}`)).statut, 404);
  assert.equal(env.MEDIAS.objets.has(cle), false);
});

test('média partagé entre deux posts : l\'annulation de l\'un ne supprime pas le fichier de l\'autre', async () => {
  const cle = await deposer(env, MP4, 'video.mp4');
  const instagram = await programmer(env, { medias: [cle] });
  await programmer(env, { reseau: 'facebook', type: 'reel', medias: [cle] });
  await appeler(env, 'POST', `/api/posts/${instagram.id}/annuler`);
  assert.equal((await lireMedia(env, `${ADRESSE}/m/${cle}`)).statut, 200);
});

test('santé : retard, dernière publication, échecs sur 7 jours', async () => {
  const vide = await appeler(env, 'GET', '/api/sante');
  assert.deepEqual({ ...vide.donnees, maintenant: undefined }, { maintenant: undefined, retard_minutes: null, derniere_publication: null, echecs_7_jours: 0, programmes: 0 });

  const post = await programmer(env);
  env.DB.base.prepare('UPDATE posts SET date_prevue = ? WHERE id = ?').run(dansMinutes(-42), post.id);
  const enEchec = await programmer(env, { reseau: 'facebook', type: 'photo' });
  env.DB.base.prepare("UPDATE posts SET statut = 'echec', echoue_le = ? WHERE id = ?").run(dansMinutes(-3 * 24 * 60), enEchec.id);
  const vieux = await programmer(env, { reseau: 'facebook', type: 'video' });
  env.DB.base.prepare("UPDATE posts SET statut = 'echec', echoue_le = ? WHERE id = ?").run(dansMinutes(-8 * 24 * 60), vieux.id);
  const publie = await programmer(env, { type: 'image' });
  env.DB.base.prepare("UPDATE posts SET statut = 'publie', publie_le = '2026-11-20T08:00:00.000Z' WHERE id = ?").run(publie.id);

  const { donnees } = await appeler(env, 'GET', '/api/sante');
  assert.equal(donnees.retard_minutes, 42);
  assert.equal(donnees.derniere_publication, '2026-11-20T08:00:00.000Z');
  assert.equal(donnees.echecs_7_jours, 1);
  assert.equal(donnees.programmes, 1);
});

test('comptes : enregistrement contrôlé, lecture', async () => {
  const bon = { marque: 'autre-marque', reseau: 'facebook', id_meta: '123456789012345', libelle: 'Autre marque', plafond_jour: 1 };
  assert.equal((await appeler(env, 'PUT', '/api/comptes', { corps: bon })).statut, 200);
  assert.equal((await appeler(env, 'PUT', '/api/comptes', { corps: { ...bon, libelle: 'Autre' } })).statut, 200);
  for (const faux of [{ id_meta: '12ab' }, { reseau: 'tiktok' }, { marque: 'Autre Marque' }, { plafond_jour: 0 }, { libelle: '' }]) {
    assert.equal((await appeler(env, 'PUT', '/api/comptes', { corps: { ...bon, ...faux } })).statut, 400, JSON.stringify(faux));
  }
  const { donnees } = await appeler(env, 'GET', '/api/comptes');
  assert.deepEqual(donnees.comptes.find((c) => c.marque === 'autre-marque'), { ...bon, libelle: 'Autre' });
});

test('aucune route ni aucun appel vers les messages privés, commentaires ou réactions', async () => {
  for (const chemin of ['/api/commentaires', '/api/messages', '/api/reactions', '/api/conversations']) {
    assert.equal((await appeler(env, 'GET', chemin)).statut, 404);
  }
  const sources = ['worker.js', ...readdirSync(new URL('../lib/', import.meta.url)).map((f) => `lib/${f}`)].map((f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).join('\n');
  assert.doesNotMatch(sources, /\/(comments|conversations|messages|reactions|replies)\b|instagram_manage_comments|instagram_manage_messages|pages_messaging|pages_manage_engagement|pages_read_user_engagement/);
});

test('liste : les posts les plus récents d\'abord, même au-delà de 500', async () => {
  const inserer = env.DB.base.prepare("INSERT INTO posts (id, marque, reseau, type, medias, date_prevue, statut, accord, accord_le, cree_le) VALUES (?, 'ma-marque', 'instagram', 'image', '[]', ?, 'publie', 'ok', 'x', 'x')");
  for (let i = 0; i < 501; i++) inserer.run(`ancien${i}`, new Date(Date.UTC(2026, 0, 1) + i * 60_000).toISOString());
  const nouveau = await programmer(env);
  const { donnees } = await appeler(env, 'GET', '/api/posts');
  assert.equal(donnees.posts.length, 500);
  assert.equal(donnees.posts[0].id, nouveau.id);
});

const mettreEnEchec = (id, champs = {}) => {
  const valeurs = { statut: 'echec', tentatives: 4, erreur: 'Panne', echoue_le: new Date().toISOString(), alerte_echec_le: new Date().toISOString(), alerte_retard_le: new Date().toISOString(), id_conteneurs: '{"enfants":[],"conteneur":"c9"}', prochain_essai: new Date().toISOString(), ...champs };
  env.DB.base.prepare(`UPDATE posts SET ${Object.keys(valeurs).map((c) => `${c} = ?`).join(', ')} WHERE id = ?`).run(...Object.values(valeurs), id);
};

test('relancer un post en échec : nouvelle date au moins 10 minutes plus tard, compteurs remis à zéro', async () => {
  const post = await programmer(env, { type: 'image' });
  mettreEnEchec(post.id);
  assert.match((await appeler(env, 'POST', `/api/posts/${post.id}/relancer`, { corps: { date_prevue: dansMinutes(5) } })).donnees.erreur, /10 minutes/);
  const date = dansMinutes(30);
  assert.equal((await appeler(env, 'POST', `/api/posts/${post.id}/relancer`, { corps: { date_prevue: date } })).statut, 200);
  const relance = ligne(env, post.id);
  assert.deepEqual(
    [relance.statut, relance.date_prevue, relance.tentatives, relance.erreur, relance.id_conteneurs, relance.echoue_le, relance.alerte_echec_le, relance.alerte_retard_le, relance.prochain_essai],
    ['programme', date, 0, null, null, null, null, null, null],
  );
  assert.equal(relance.accord, 'ok du gérant le 27/11 à 22 h');
  assert.equal(env.DB.base.prepare("SELECT count(*) AS n FROM journal WHERE evenement = 'relance'").get().n, 1);
  assert.equal((await appeler(env, 'POST', `/api/posts/${post.id}/relancer`, { corps: { date_prevue: date } })).statut, 409);
  assert.equal((await appeler(env, 'POST', '/api/posts/inconnu/relancer', { corps: { date_prevue: date } })).statut, 404);
});

test('relancer refuse un envoi Facebook incertain tant que la page n\'a pas été vérifiée', async () => {
  const post = await programmer(env, { reseau: 'facebook', type: 'photo' });
  mettreEnEchec(post.id, { envoi_tente_le: new Date().toISOString() });
  const refus = await appeler(env, 'POST', `/api/posts/${post.id}/relancer`, { corps: { date_prevue: dansMinutes(30) } });
  assert.equal(refus.statut, 409);
  assert.match(refus.donnees.erreur, /page Facebook/);
  assert.equal((await appeler(env, 'POST', `/api/posts/${post.id}/relancer`, { corps: { date_prevue: dansMinutes(30), page_verifiee: true } })).statut, 200);
  assert.equal(ligne(env, post.id).envoi_tente_le, null);
});

test('relancer refuse si les médias ont été effacés ou si le plafond du jour est atteint', async () => {
  const post = await programmer(env, { type: 'image' });
  mettreEnEchec(post.id);
  env.MEDIAS.objets.delete(post.medias[0]);
  assert.match((await appeler(env, 'POST', `/api/posts/${post.id}/relancer`, { corps: { date_prevue: dansMinutes(30) } })).donnees.erreur, /[Mm]édia.*effacé/);

  const autre = await programmer(env, { type: 'image', date_prevue: dansMinutes(3 * 24 * 60) });
  mettreEnEchec(autre.id);
  const jour = jourParis(dansMinutes(3 * 24 * 60));
  await programmer(env, { date_prevue: parisVersUtc(`${jour} 08:00`) });
  await programmer(env, { date_prevue: parisVersUtc(`${jour} 09:00`) });
  assert.equal((await appeler(env, 'POST', `/api/posts/${autre.id}/relancer`, { corps: { date_prevue: parisVersUtc(`${jour} 10:00`) } })).statut, 409);
});

test('/sante sans jeton pour une sonde externe : « ok », ou 503 dès qu\'un post a plus de 30 minutes de retard, sans détail', async () => {
  const ok = await appeler(env, 'GET', '/sante', { jeton: null });
  assert.deepEqual([ok.statut, ok.donnees], [200, 'ok']);
  const post = await programmer(env);
  env.DB.base.prepare('UPDATE posts SET date_prevue = ? WHERE id = ?').run(dansMinutes(-29), post.id);
  assert.equal((await appeler(env, 'GET', '/sante', { jeton: null })).statut, 200);
  env.DB.base.prepare('UPDATE posts SET date_prevue = ? WHERE id = ?').run(dansMinutes(-31), post.id);
  const retard = await appeler(env, 'GET', '/sante', { jeton: null });
  assert.deepEqual([retard.statut, retard.donnees], [503, 'retard']);
});

test('identifiants de post : 12 minuscules ou chiffres, jamais un tiret en tête que les scripts prendraient pour une option', async () => {
  const ids = Array.from({ length: 3000 }, nouvelId);
  assert.deepEqual(ids.filter((id) => !/^[a-z0-9]{12}$/.test(id)), []);
  assert.equal(new Set(ids).size, ids.length);
  assert.match((await programmer(env)).id, /^[a-z0-9]{12}$/);
});
