import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import worker from '../worker.js';
import { dateParis, parisVersUtc } from '../lib/heure.js';
import { ADRESSE, JETON, MP4, fauxReseau, ligne, nouvelEnv, programmer } from './outils.mjs';

const lancer = promisify(execFile);
const racine = new URL('..', import.meta.url).pathname;
let env;
let serveur;
let dossier;

before(async () => {
  serveur = createServer(async (req, res) => {
    const morceaux = [];
    for await (const morceau of req) morceaux.push(morceau);
    const headers = new Headers(Object.entries(req.headers).map(([cle, valeur]) => [cle, String(valeur)]));
    const avecCorps = !['GET', 'HEAD'].includes(req.method);
    const reponse = await worker.fetch(new Request(`${ADRESSE}${req.url}`, { method: req.method, headers, body: avecCorps ? Buffer.concat(morceaux) : undefined }), env, { waitUntil: () => {} });
    res.writeHead(reponse.status, Object.fromEntries(reponse.headers));
    res.end(Buffer.from(await reponse.arrayBuffer()));
  });
  await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));
  dossier = mkdtempSync(join(tmpdir(), 'publication-reseaux-'));
  writeFileSync(join(dossier, 'adresse'), `http://127.0.0.1:${serveur.address().port}\n`);
  writeFileSync(join(dossier, 'jeton-admin'), `${JETON}\n`);
  writeFileSync(join(dossier, 'legende.txt'), 'Avant, après.\n#mamarque\n');
  writeFileSync(join(dossier, 'video.mp4'), MP4);
});

after(() => {
  serveur.close();
  rmSync(dossier, { recursive: true, force: true });
});

beforeEach(() => {
  env = nouvelEnv();
  fauxReseau(env);
});

const script = (nom, args = [], config = dossier) => lancer('node', [join(racine, 'scripts', nom), ...args], { cwd: dossier, env: { ...process.env, PUBLICATION_RESEAUX_CONFIG: config } });
const refus = async (promesse) => {
  try {
    await promesse;
  } catch (erreur) {
    return erreur;
  }
  assert.fail('le script aurait dû s\'arrêter en erreur');
};

const dateDansDeuxJours = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(Date.now() + 2 * 86_400_000)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} 07:30`;
};

test('chaque script a une aide --help', async () => {
  for (const nom of ['programmer.mjs', 'liste.mjs', 'annuler.mjs', 'essai.mjs', 'relancer.mjs', 'sante.mjs', 'mesures.mjs', 'deployer.mjs']) {
    const { stdout } = await script(nom, ['--help'], '/nulle/part');
    assert.match(stdout, /Usage : node scripts\//, nom);
  }
});

test('programmer : heure de Paris convertie, médias déposés, id et jour en français affichés', async () => {
  const date = dateDansDeuxJours();
  const { stdout } = await script('programmer.mjs', ['--marque', 'ma-marque', '--reseau', 'instagram', '--type', 'reel', '--date', date, '--legende', 'legende.txt', '--media', 'video.mp4', '--accord', 'ok du gérant le 27/11 à 22 h']);
  const [post] = env.DB.base.prepare('SELECT * FROM posts').all();
  assert.equal(post.date_prevue, parisVersUtc(date));
  assert.equal(post.legende, 'Avant, après.\n#mamarque');
  assert.equal(post.accord, 'ok du gérant le 27/11 à 22 h');
  assert.equal(env.MEDIAS.objets.size, 1);
  assert.match(stdout, new RegExp(post.id));
  assert.ok(stdout.includes(`${dateParis(post.date_prevue)} (heure de Paris)`), stdout);
  assert.match(stdout, /(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) \d{2}\/\d{2}\/\d{4} à 7 h 30/);
});

test('programmer : refus clairs (accord manquant, fichier absent, date illisible, refus du service)', async () => {
  const base = ['--marque', 'ma-marque', '--reseau', 'instagram', '--type', 'reel', '--date', dateDansDeuxJours(), '--media', 'video.mp4'];
  assert.match((await refus(script('programmer.mjs', base))).stderr, /--accord/);
  assert.match((await refus(script('programmer.mjs', [...base, '--accord', '  ']))).stderr, /--accord/);
  assert.match((await refus(script('programmer.mjs', [...base, '--accord', 'ok', '--media', 'absente.mp4']))).stderr, /absente\.mp4.*introuvable/);
  assert.match((await refus(script('programmer.mjs', [...base.slice(0, 7), 'demain', '--media', 'video.mp4', '--accord', 'ok']))).stderr, /AAAA-MM-JJ/);
  assert.match((await refus(script('programmer.mjs', [...base, '--accord', 'ok', '--marque', 'autre-marque']))).stderr, /Compte inconnu : autre-marque.*ma-marque instagram/);
  assert.equal(env.DB.base.prepare('SELECT count(*) AS n FROM posts').get().n, 0);
  assert.equal(env.MEDIAS.objets.size, 0, 'aucun média déposé si la demande est refusée d\'avance');
});

test('liste, essai, annuler, santé', async () => {
  const post = await programmer(env, { type: 'reel' });
  const liste = (await script('liste.mjs')).stdout;
  assert.match(liste, new RegExp(`${post.id}.*ma-marque instagram reel.*programme`));
  assert.match((await script('liste.mjs', ['--statut', 'publie'])).stdout, /Aucun post/);

  const essai = (await script('essai.mjs', [post.id])).stdout;
  assert.match(essai, /rien n'a été publié/);
  assert.match(essai, /IN_PROGRESS/);
  assert.equal(ligne(env, post.id).statut, 'programme');

  const sante = (await script('sante.mjs')).stdout;
  assert.match(sante, /Posts programmés : 1/);
  assert.match(sante, /Échecs sur 7 jours : 0/);

  assert.match((await script('annuler.mjs', [post.id])).stdout, /annulé/);
  assert.equal(ligne(env, post.id).statut, 'annule');
  assert.match((await refus(script('annuler.mjs', [post.id]))).stderr, /Refusé \(409\)/);
  assert.match((await refus(script('annuler.mjs', []))).stderr, /Usage/);
});

test('mesures : tableau markdown, une ligne par post', async () => {
  env.DB.base.prepare(`INSERT INTO posts (id, marque, reseau, type, legende, medias, date_prevue, statut, id_publie, permalien, accord, accord_le, cree_le, publie_le)
    VALUES ('p1', 'ma-marque', 'instagram', 'reel', 'Avant | après
suite', '[]', '2026-11-20T08:00:00.000Z', 'publie', '1790001', 'https://www.instagram.com/reel/x/', 'ok', '2026-11-19T08:00:00.000Z', '2026-11-19T08:00:00.000Z', '2026-11-20T08:00:00.000Z')`).run();
  env.DB.base.prepare("INSERT INTO mesures VALUES ('p1', '2026-11-30T06:00:00.000Z', '{\"vues\":1200,\"couverture\":900,\"jaime\":80,\"commentaires\":5,\"partages\":12,\"enregistrements\":30}')").run();
  const { stdout } = await script('mesures.mjs', ['--depuis', '2026-11-01', '--sortie', 'bilan.md']);
  assert.match(stdout, /1 post/);
  const lignes = readFileSync(join(dossier, 'bilan.md'), 'utf8').trim().split('\n');
  assert.match(lignes.find((l) => l.startsWith('| Publié')), /Vues \| Couverture \| J'aime \| Commentaires \| Partages \| Enregistrements \| Abonnés/);
  const ligneP1 = lignes.find((l) => l.includes('1 200'));
  assert.ok(ligneP1, lignes.join('\n'));
  assert.match(ligneP1, /vendredi 20\/11\/2026 à 9 h 00 \| ma-marque \| instagram \| reel \| Avant \\\| après suite \| 1 200 \| 900 \| 80 \| 5 \| 12 \| 30 \| - \| lundi 30\/11\/2026 à 7 h 00 \| \[lien\]\(https:\/\/www\.instagram\.com\/reel\/x\/\) \|/);
  assert.match((await refus(script('mesures.mjs', ['--depuis', '01/11/2026', '--sortie', 'x.md']))).stderr, /AAAA-MM-JJ/);
});

test('relancer : nouvelle date en heure de Paris ; envoi Facebook incertain refusé sans --j-ai-verifie-la-page', async () => {
  const echec = (id, champs = '') => env.DB.base.prepare(`UPDATE posts SET statut = 'echec', tentatives = 4, erreur = 'Panne', echoue_le = ?${champs} WHERE id = ?`).run(new Date().toISOString(), id);
  const date = dateDansDeuxJours();
  const image = await programmer(env, { type: 'image' });
  echec(image.id);
  assert.match((await refus(script('relancer.mjs', [image.id]))).stderr, /--date/);
  const { stdout } = await script('relancer.mjs', [image.id, '--date', date]);
  assert.ok(stdout.includes(dateParis(parisVersUtc(date))), stdout);
  assert.deepEqual([ligne(env, image.id).statut, ligne(env, image.id).date_prevue], ['programme', parisVersUtc(date)]);

  const photo = await programmer(env, { reseau: 'facebook', type: 'photo' });
  echec(photo.id, `, envoi_tente_le = '${new Date().toISOString()}'`);
  assert.match((await refus(script('relancer.mjs', [photo.id, '--date', date]))).stderr, /page Facebook.*--j-ai-verifie-la-page/s);
  assert.equal(ligne(env, photo.id).statut, 'echec');
  await script('relancer.mjs', [photo.id, '--date', date, '--j-ai-verifie-la-page']);
  assert.equal(ligne(env, photo.id).statut, 'programme');
});

test('configuration absente : message qui dit quoi faire', async () => {
  const { stderr } = await refus(script('sante.mjs', [], '/nulle/part'));
  assert.match(stderr, /\/nulle\/part\/adresse.*deployer/);
});
