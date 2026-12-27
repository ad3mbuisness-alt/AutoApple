import { probe } from './flow.js';
import { alert } from './notify.js';

export function startWatchdog() {
  setInterval(
    async () => {
      try {
        const alive = await probe();
        if (!alive) await alert('Session Apple morte, reprise VNC necessaire', 'warn');
      } catch {
        await alert('Watchdog en erreur', 'error');
      }
    },
    4 * 3600 * 1000,
  ).unref();
}