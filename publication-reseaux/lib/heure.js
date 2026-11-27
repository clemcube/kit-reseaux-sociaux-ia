const PARIS = 'Europe/Paris';
const chiffres = new Intl.DateTimeFormat('en-GB', { timeZone: PARIS, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
const lisible = new Intl.DateTimeFormat('fr-FR', { timeZone: PARIS, hourCycle: 'h23', weekday: 'long', year: 'numeric', month: '2-digit', day: '2-digit', hour: 'numeric', minute: '2-digit' });

const parties = (format, instant) => Object.fromEntries(format.formatToParts(new Date(instant)).map(({ type, value }) => [type, value]));

const enParis = (instant) => {
  const p = parties(chiffres, instant);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
};

export const parisVersUtc = (texte) => {
  const m = String(texte).trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})$/);
  if (!m) throw new Error(`Date « ${texte} » illisible : écrivez AAAA-MM-JJ HH:MM en heure de Paris, par exemple 2026-12-01 07:30.`);
  const voulue = `${m[1]}-${m[2]}-${m[3]} ${m[4].padStart(2, '0')}:${m[5]}`;
  const commeUtc = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]));
  const possibles = [1, 2].map((heures) => commeUtc - heures * 3_600_000).filter((instant) => enParis(instant) === voulue);
  if (possibles.length === 0) throw new Error(`${voulue} n'existe pas à Paris (date impossible, ou heure sautée au passage à l'heure d'été).`);
  if (possibles.length === 2) throw new Error(`${voulue} existe deux fois à Paris (passage à l'heure d'hiver) : choisissez avant 02:00 ou à partir de 03:00.`);
  return new Date(possibles[0]).toISOString();
};

export const dateParis = (iso) => {
  const p = parties(lisible, iso);
  return `${p.weekday} ${p.day}/${p.month}/${p.year} à ${Number(p.hour)} h ${p.minute}`;
};

export const jourParis = (iso) => enParis(iso).slice(0, 10);
