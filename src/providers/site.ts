import { FatalError } from './types.js';

const BASE = process.env.SITE_BASE as string;
const H = {
  Authorization: `Bearer ${process.env.SITE_TOKEN}`,
  'content-type': 'application/json',
};

async function post(path: string, body: unknown) {
  const r = await fetch(`${BASE}${path}`, { method: 'POST', headers: H, body: JSON.stringify(body) });
  if (!r.ok) throw new FatalError(`${path} ${r.status}`);
}

export const site = {
  codeRequested: (id: string, resend: boolean) =>
    post('/api/bot/code-requested', { postulationId: id, digits: 6, resend }),
  result: (id: string, success: boolean, message?: string) =>
    post('/api/bot/result', { postulationId: id, success, message }),
  blacklisted: (id: string) => post('/api/bot/blacklisted', { postulationId: id }),
};