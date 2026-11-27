import { Refus, mediaEnAttente } from './base.js';
import { nouveauJeton } from './crypto.js';

export const MO = 1024 * 1024;
const ftyp = (octets) => String.fromCharCode(...octets.slice(4, 8)) === 'ftyp';
const FORMATS = {
  jpg: { type: 'image/jpeg', max: 8 * MO, reconnu: (o) => o[0] === 0xff && o[1] === 0xd8 && o[2] === 0xff },
  png: { type: 'image/png', max: 8 * MO, reconnu: (o) => [0x89, 0x50, 0x4e, 0x47].every((v, i) => o[i] === v) },
  mp4: { type: 'video/mp4', max: 95 * MO, reconnu: ftyp },
  mov: { type: 'video/quicktime', max: 95 * MO, reconnu: ftyp },
};
const MOTIF_CLE = /^[\w-]{43}\.(jpg|png|mp4|mov)$/;

export const extension = (cle) => cle.split('.').pop();
export const estVideo = (cle) => ['mp4', 'mov'].includes(extension(cle));
export const cleValide = (cle) => typeof cle === 'string' && MOTIF_CLE.test(cle);

export const deposerMedia = async (request, env, url) => {
  const demandee = (url.searchParams.get('nom') ?? '').split('.').pop().toLowerCase();
  const ext = demandee === 'jpeg' ? 'jpg' : demandee;
  const format = FORMATS[ext];
  if (!format) throw new Refus('Format refusé : jpeg, png, mp4 ou mov seulement (nom du fichier attendu dans ?nom=).', 415);
  const taille = Number(request.headers.get('Content-Length'));
  if (!taille) throw new Refus('Taille du fichier inconnue (en-tête Content-Length manquant).', 411);
  if (taille > format.max) throw new Refus(`Fichier trop gros : ${(taille / MO).toFixed(1)} Mo, ${format.max / MO} Mo au plus pour un ${ext}.`, 413);

  const cle = `${nouveauJeton()}.${ext}`;
  await env.MEDIAS.put(cle, request.body, { httpMetadata: { contentType: format.type } });
  const debut = new Uint8Array(await (await env.MEDIAS.get(cle, { range: { offset: 0, length: 16 } })).arrayBuffer());
  if (!format.reconnu(debut)) {
    await env.MEDIAS.delete(cle);
    throw new Refus(`Le contenu ne correspond pas à un fichier ${ext} : fichier refusé.`, 415);
  }
  return { cle, type: format.type, taille };
};

export const servirMedia = async (env, cle, methode) => {
  const introuvable = new Response('Introuvable', { status: 404 });
  if (!cleValide(cle) || !(await mediaEnAttente(env, cle))) return introuvable;
  const objet = methode === 'HEAD' ? await env.MEDIAS.head(cle) : await env.MEDIAS.get(cle);
  if (!objet) return introuvable;
  return new Response(methode === 'HEAD' ? null : objet.body, { headers: { 'Content-Type': objet.httpMetadata.contentType, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
};
