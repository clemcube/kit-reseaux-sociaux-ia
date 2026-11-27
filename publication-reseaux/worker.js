import { repondre } from './lib/api.js';
import { CRON_MESURES, passageDuLundi } from './lib/mesures.js';
import { passerPublications } from './lib/publication.js';

export default {
  fetch: (request, env) => repondre(request, env),
  scheduled: (controller, env, ctx) => {
    const instant = new Date(controller.scheduledTime);
    ctx.waitUntil(controller.cron === CRON_MESURES ? passageDuLundi(env, instant) : passerPublications(env, instant));
  },
};
