import express from 'express';
import { Queue } from 'bullmq';
import { db } from './db.js';
import { norm, pending } from './flow.js';
import { site } from './providers/site.js';

const app = express();
app.use(express.json({ limit: '256kb' }));

const queue = new Queue('runs', { connection: { url: process.env.REDIS_URL as string } });

function auth(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (req.headers.authorization !== `Bearer ${process.env.SITE_TOKEN}`) return res.status(401).end();
  next();
}

app.get('/health', (_req, res) => res.json({ ok: true }));

app.post('/webhook/postulation', auth, async (req, res) => {
  const { postulationId, identifier, testOption } = req.body;
  const msisdn = norm(identifier);

  if (!/^\+33[67]\d{8}$/.test(msisdn)) {
    await site.blacklisted(postulationId).catch(() => {});
    return res.status(422).end();
  }

  try {
    const r = await db.query(
      'insert into runs(postulation_id, msisdn, operator) values($1, $2, $3) returning id',
      [postulationId, msisdn, testOption || null],
    );
    await queue.add('attach', { runId: r.rows[0].id, postulationId, msisdn });
    res.status(202).end();
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === '23505') {
      await site.blacklisted(postulationId).catch(() => {});
      return res.status(409).end();
    }
    res.status(500).end();
  }
});

app.post('/webhook/code', auth, async (req, res) => {
  const { postulationId, code } = req.body;
  const w = pending.get(postulationId);
  if (!w) return res.json({ success: false, message: 'Session expiree, recommence.' });
  w.deliver(String(code || ''));
  const out = await w.outcome;
  res.json(out);
});

app.listen(Number(process.env.PORT || 3000), '0.0.0.0');