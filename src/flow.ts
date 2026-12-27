import { chromium, type BrowserContext, type Page } from 'playwright';
import { StepError, FatalError, type Outcome } from './providers/types.js';
import { db, shot } from './db.js';
import { site } from './providers/site.js';

const PROFILE = '/profile';
const SETTINGS = 'https://tv.apple.com/fr/account/settings';
let ctx: BrowserContext | null = null;

export const pending = new Map<
  string,
  { deliver: (c: string) => void; finish: (r: Outcome) => void; outcome: Promise<Outcome> }
>();

async function context(): Promise<BrowserContext> {
  if (ctx) return ctx;
  const proxy = process.env.PROXY_URL
    ? {
        server: process.env.PROXY_URL,
        username: process.env.PROXY_USER,
        password: process.env.PROXY_PASS,
      }
    : undefined;
  ctx = await chromium.launchPersistentContext(PROFILE, {
    channel: 'chrome',
    headless: false,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    viewport: { width: 1440, height: 900 },
    proxy,
    ignoreDefaultArgs: ['--enable-automation'],
    args: ['--disable-blink-features=AutomationControlled', '--no-first-run'],
  });
  ctx.on('close', () => {
    ctx = null;
  });
  return ctx;
}

async function clickAny(page: Page, names: RegExp[]) {
  for (const re of names) {
    const l = page.getByRole('button', { name: re });
    if (await l.count()) return l.first().click({ timeout: 15000 });
  }
  throw new StepError(`bouton introuvable ${names.map(String).join('|')}`);
}

export function norm(raw: string) {
  const d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('33')) return `+${d}`;
  if (d.startsWith('0')) return `+33${d.slice(1)}`;
  return `+${d}`;
}

export async function probe() {
  const page = await (await context()).newPage();
  try {
    await page.goto(SETTINGS, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2500);
    return (await page.getByRole('button', { name: /Se connecter|Sign In/i }).count()) === 0;
  } finally {
    await page.close().catch(() => {});
  }
}

function waiter(id: string, timeoutMs: number) {
  let deliver!: (c: string) => void;
  let finish!: (r: Outcome) => void;
  const outcome = new Promise<Outcome>((res) => {
    finish = res;
  });
  const code = new Promise<string>((res, rej) => {
    deliver = res;
    const t = setTimeout(() => rej(new StepError('code_timeout')), timeoutMs);
    t.unref();
  });
  pending.set(id, { deliver, finish, outcome });
  return { code, finish };
}

export async function runFlow(runId: string, postulationId: string, msisdn: string) {
  const page = await (await context()).newPage();
  const mark = (s: string) =>
    db.query('insert into run_events(run_id, step) values($1, $2)', [runId, s]).catch(() => {});

  try {
    if (!/^\+33[67]\d{8}$/.test(msisdn)) throw new FatalError('prefixe_ineligible');

    await mark('open');
    await page.goto(SETTINGS, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2500);
    if (await page.getByRole('button', { name: /Se connecter|Sign In/i }).count())
      throw new FatalError('session_morte');

    await mark('add');
    await clickAny(page, [/Ajouter un mode de paiement/i]);

    await mark('mobile');
    await clickAny(page, [/Facture mobile/i, /Mobile phone/i]);

    const tel = page.locator('input[type="tel"], input[inputmode="numeric"]').first();
    await tel.waitFor({ timeout: 15000 });

    await mark('number');
    await tel.click();
    await tel.type(msisdn, { delay: 90 });
    await clickAny(page, [/Continuer/i, /Envoyer/i]);

    let ok = false;

    for (let attempt = 0; attempt < 3 && !ok; attempt++) {
      const w = waiter(postulationId, 180000);
      await site.codeRequested(postulationId, attempt > 0);

      let code: string;
      try {
        code = await w.code;
      } catch (e) {
        w.finish({ success: false, message: 'Delai depasse.' });
        pending.delete(postulationId);
        throw e;
      }

      await mark('verify');
      const otp = page
        .locator('input[autocomplete="one-time-code"], input[inputmode="numeric"]')
        .last();
      await otp.fill('');
      await otp.type(code, { delay: 120 });
      await clickAny(page, [/Vérifier/i, /Valider/i, /Confirmer/i]);

      ok = await page
        .getByText(/Facture mobile/i)
        .waitFor({ timeout: 20000 })
        .then(() => true)
        .catch(() => false);

      if (!ok) {
        w.finish({ success: false, message: 'Code invalide ou expire.' });
        pending.delete(postulationId);
        await clickAny(page, [/Renvoyer/i]).catch(() => {});
      }
    }

    const last = pending.get(postulationId);
    last?.finish({ success: ok, message: ok ? undefined : 'Code refuse.' });
    pending.delete(postulationId);

    if (!ok) throw new FatalError('code_refuse');
    await mark('done');
  } catch (e) {
    const p = await shot(page, runId);
    await db.query('update runs set shot_path = $1 where id = $2', [p, runId]).catch(() => {});
    throw e;
  } finally {
    await page.close().catch(() => {});
  }
}