export const alerter = async (env, texte) => {
  if (!env.TELEGRAM_JETON || !env.TELEGRAM_CHAT) return false;
  try {
    env.budget?.depenser();
    const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_JETON}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT, text: `Publication réseaux : ${texte}` }),
      signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) console.error(`alerte Telegram : ${r.status}`);
    return r.ok;
  } catch (erreur) {
    console.error(`alerte Telegram : ${erreur.message}`);
    return false;
  }
};
