export const VERSION_GRAPH = 'v27.0';
const GRAPH = `https://graph.facebook.com/${VERSION_GRAPH}`;
const RUPLOAD = `https://rupload.facebook.com/video-upload/${VERSION_GRAPH}`;
const DELAI = 25_000;

export class ErreurMeta extends Error {
  constructor(message, code, refuseeParMeta = false) {
    super(code ? `${message} (code Meta ${code})` : message);
    this.refuseeParMeta = refuseeParMeta;
  }
}

const CODES_PASSAGERS = new Set([1, 2, 341, -1, -2]);
const effetIncertain = (r, erreur) => r.status >= 500 || erreur.is_transient === true || CODES_PASSAGERS.has(erreur.code);

const lire = async (r) => {
  const donnees = await r.json().catch(() => ({}));
  if (donnees.error) throw new ErreurMeta(donnees.error.message, donnees.error.code, !effetIncertain(r, donnees.error));
  if (!r.ok) throw new ErreurMeta(`réponse HTTP ${r.status} sans explication de Meta`);
  return donnees;
};

export const sans = (params) => Object.fromEntries(Object.entries(params).filter(([, valeur]) => valeur !== undefined && valeur !== ''));

export const clientMeta = (env) => {
  const client = {};
  let pages;
  const envoyer = async (adresse, options = {}) => {
    env.budget.depenser();
    return lire(await fetch(adresse, { ...options, signal: AbortSignal.timeout(DELAI) }));
  };
  client.lire = (chemin, params = {}, jeton = env.META_JETON) => {
    const adresse = new URL(`${GRAPH}/${chemin}`);
    adresse.search = new URLSearchParams({ ...params, access_token: jeton });
    return envoyer(adresse);
  };
  client.ecrire = (chemin, params, jeton = env.META_JETON) => envoyer(`${GRAPH}/${chemin}`, { method: 'POST', body: new URLSearchParams({ ...params, access_token: jeton }) });
  client.envoyerVideo = (videoId, adresse, jeton) => envoyer(`${RUPLOAD}/${videoId}`, { method: 'POST', headers: { Authorization: `OAuth ${jeton}`, file_url: adresse } });
  client.jetonPage = async (pageId) => {
    pages ??= (await client.lire('me/accounts', { fields: 'id,name,access_token', limit: 100 })).data;
    const page = pages.find((p) => p.id === pageId);
    if (!page?.access_token) throw new ErreurMeta(`Page ${pageId} absente des pages du jeton : ajoutez-la aux actifs de l'utilisateur système.`);
    return page.access_token;
  };
  return client;
};
