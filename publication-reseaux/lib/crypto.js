const base64url = (octets) => btoa(String.fromCharCode(...octets)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const hex = (tampon) => [...new Uint8Array(tampon)].map((o) => o.toString(16).padStart(2, '0')).join('');

export const nouveauJeton = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
const ALPHABET_ID = 'abcdefghijklmnopqrstuvwxyz0123456789';
export const nouvelId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (octet) => ALPHABET_ID[octet % ALPHABET_ID.length]).join('');
const sha256 = async (texte) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texte)));

export const egaux = async (a, b) => {
  const [ha, hb] = await Promise.all([sha256(a), sha256(b)]);
  let ecart = 0;
  for (let i = 0; i < ha.length; i++) ecart |= ha.charCodeAt(i) ^ hb.charCodeAt(i);
  return ecart === 0;
};
