import { Worker } from 'bullmq';
import { runFlow } from './flow.js';
import { db } from './db.js';
import { alert } from './notify.js';
import { site } from './providers/site.js';
import { FatalError } from './providers/types.js';
import { startWatchdog } from './watchdog.js';

startWatchdog();

new Worker(
  'runs',
  async (job) => {
    const { runId, postulationId, msisdn } = job.data;

    await db.query("update runs set status = 'running', attempts = attempts + 1 where id = $1", [runId]);

    try {
      await runFlow(runId, postulationId, msisdn);
      await db.query("update runs set status = 'added' where id = $1", [runId]);
      await alert(`${msisdn} ajoute`, 'ok');
    } catch (e) {
      const err = e as Error;
      const fatal = e instanceof FatalError || job.attemptsMade + 1 >= 2;

      await db.query('update runs set status = $1, reason = $2 where id = $3', [
        fatal ? 'failed' : 'queued',
        err.message,
        runId,
      ]);
      await site.result(postulationId, false, err.message).catch(() => {});

      if (fatal) {
        await site.blacklisted(postulationId).catch(() => {});
        await alert(`${msisdn} echec: ${err.message}`, 'error');
      }
      throw e;
    }
  },
  { connection: { url: process.env.REDIS_URL as string }, concurrency: 1 },
);