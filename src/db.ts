import pg from 'pg';
import type { Page } from 'playwright';

export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });

export async function shot(page: Page, runId: string) {
  const path = `/shots/${runId}-${Date.now()}.png`;
  await page.screenshot({ path, fullPage: true }).catch(() => {});
  return path;
}