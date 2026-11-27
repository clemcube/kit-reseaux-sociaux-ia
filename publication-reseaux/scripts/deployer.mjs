import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { arreter, dossierConfig, lireArguments } from './commun.mjs';

const AIDE = `Usage : node scripts/deployer.mjs

Met en ligne le service sur le compte Cloudflare connecté dans ~/.config/publication-reseaux-wrangler :
  1. crée la base D1 et le stockage R2 en juridiction UE s'ils n'existent pas ;
  2. écrit leurs identifiants et l'adresse du service dans wrangler.local.toml (copie de wrangler.toml, ignorée par git), applique schema.sql ;
  3. déploie le Worker et ses deux crons, envoie les secrets ;
  4. enregistre les comptes de ${join(dossierConfig, 'comptes.json')}.

Réglages lus dans ${join(dossierConfig, 'reglages.json')} : META_JETON (obligatoire),
TELEGRAM_JETON et TELEGRAM_CHAT (obligatoires : les alertes d'échec partent là). Le jeton admin est créé au premier passage.
reglages.json est rendu lisible par vous seul (droits 600), comme le jeton admin.`;
lireArguments(AIDE);

const racineProjet = fileURLToPath(new URL('..', import.meta.url));
const configWrangler = join(homedir(), '.config/publication-reseaux-wrangler');
const nom = 'publication-reseaux';
const bucket = 'publication-reseaux-medias';

const lireJson = (chemin, defaut) => (existsSync(chemin) ? JSON.parse(readFileSync(chemin, 'utf8')) : defaut);
mkdirSync(dossierConfig, { recursive: true, mode: 0o700 });
const fichierJeton = join(dossierConfig, 'jeton-admin');
if (!existsSync(fichierJeton)) writeFileSync(fichierJeton, randomBytes(32).toString('base64url'), { mode: 0o600 });
const fichierReglages = join(dossierConfig, 'reglages.json');
if (existsSync(fichierReglages)) chmodSync(fichierReglages, 0o600);
const reglages = lireJson(fichierReglages, {});
const secrets = {
  JETON_ADMIN: readFileSync(fichierJeton, 'utf8').trim(),
  META_JETON: reglages.META_JETON,
  TELEGRAM_JETON: reglages.TELEGRAM_JETON,
  TELEGRAM_CHAT: reglages.TELEGRAM_CHAT,
};
const manquants = Object.keys(secrets).filter((cle) => !secrets[cle]);
if (manquants.length) arreter(`Réglages manquants dans ${join(dossierConfig, 'reglages.json')} : ${manquants.join(', ')} (README, étape 2).`);
const comptes = lireJson(join(dossierConfig, 'comptes.json'), []);
if (!comptes.length) arreter(`Aucun compte dans ${join(dossierConfig, 'comptes.json')} (README, étape 2).`);

const configLocale = 'wrangler.local.toml';
const wrangler = (args, options = {}) =>
  execFileSync('npx', ['--yes', 'wrangler@4', ...args], { stdio: 'inherit', cwd: racineProjet, ...options, env: { ...process.env, XDG_CONFIG_HOME: configWrangler } });
const wranglerLocal = (args) => wrangler([...args, '--config', configLocale]);
wrangler(['whoami'], { stdio: 'ignore' });
const jetonCloudflare = readFileSync(join(configWrangler, '.wrangler/config/default.toml'), 'utf8').match(/^oauth_token = "([^"]+)"/m)?.[1]
  ?? arreter('Wrangler non connecté : XDG_CONFIG_HOME=~/.config/publication-reseaux-wrangler npx wrangler@4 login');
const api = async (chemin, options = {}) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4${chemin}`, { ...options, headers: { Authorization: `Bearer ${jetonCloudflare}`, 'Content-Type': 'application/json', ...options.headers } });
  const j = await r.json();
  if (!j.success) throw new Error(`${chemin} : ${JSON.stringify(j.errors)}`);
  return j.result;
};
const [compte] = await api('/accounts');
const racine = `/accounts/${compte.id}`;

const bases = await api(`${racine}/d1/database?per_page=100`);
const d1 = bases.find((b) => b.name === nom) ?? (await api(`${racine}/d1/database`, { method: 'POST', body: JSON.stringify({ name: nom, jurisdiction: 'eu' }) }));
const ue = { 'cf-r2-jurisdiction': 'eu' };
const buckets = (await api(`${racine}/r2/buckets`, { headers: ue })).buckets ?? [];
if (!buckets.some((b) => b.name === bucket)) await api(`${racine}/r2/buckets`, { method: 'POST', headers: ue, body: JSON.stringify({ name: bucket }) });
const { subdomain } = await api(`${racine}/workers/subdomain`).catch(() => arreter('Aucun sous-domaine workers.dev sur ce compte : ouvrez Workers et Pages une fois dans le tableau de bord Cloudflare pour le créer.'));
const adresse = `https://${nom}.${subdomain}.workers.dev`;

writeFileSync(join(racineProjet, configLocale), readFileSync(join(racineProjet, 'wrangler.toml'), 'utf8')
  .replace(/^database_id = ".*"$/m, `database_id = "${d1.uuid}"`)
  .replace(/^ADRESSE_PUBLIQUE = ".*"$/m, `ADRESSE_PUBLIQUE = "${adresse}"`));

wranglerLocal(['d1', 'execute', nom, '--remote', '--file=schema.sql']);
wranglerLocal(['deploy']);
const fichierSecrets = join(dossierConfig, 'envoi.secrets.json');
writeFileSync(fichierSecrets, JSON.stringify(secrets), { mode: 0o600 });
try {
  wranglerLocal(['secret', 'bulk', fichierSecrets]);
} finally {
  rmSync(fichierSecrets, { force: true });
}
writeFileSync(join(dossierConfig, 'adresse'), `${adresse}\n`);

const enregistrer = async (fiche, essais = 10) => {
  const r = await fetch(`${adresse}/api/comptes`, { method: 'PUT', headers: { Authorization: `Bearer ${secrets.JETON_ADMIN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(fiche) }).catch(() => null);
  if (r?.ok) return;
  if (r?.status === 400) arreter(`Compte refusé (${fiche.marque} ${fiche.reseau}) : ${(await r.json()).erreur}`);
  if (essais === 0) arreter(`Le service ne répond pas encore à ${adresse} : relancez node scripts/deployer.mjs dans une minute.`);
  await new Promise((ok) => setTimeout(ok, 6000));
  return enregistrer(fiche, essais - 1);
};
for (const fiche of comptes) await enregistrer(fiche);

console.log(`\nService en ligne : ${adresse}
Comptes enregistrés : ${comptes.map((c) => `${c.marque} ${c.reseau}`).join(', ')}
Jeton admin : ${fichierJeton}
Vérifier : node scripts/sante.mjs`);
