const LEVELS = {
  info: { color: 0x3b82f6, label: 'Info', emoji: '🔵' },
  ok: { color: 0x22c55e, label: 'Succès', emoji: '🟢' },
  warn: { color: 0xf59e0b, label: 'Alerte', emoji: '🟠' },
  error: { color: 0xef4444, label: 'Échec', emoji: '🔴' },
} as const;

export type Level = keyof typeof LEVELS;

const IS_COMPONENTS_V2 = 1 << 15;

const T = {
  section: 9,
  textDisplay: 10,
  thumbnail: 11,
  separator: 14,
  container: 17,
} as const;

const MAX_BODY = 3800;

const truncate = (s: string, max = MAX_BODY) =>
  s.length > max ? `${s.slice(0, max - 1)}…` : s;

export async function alert(text: string, level: Level = 'info') {
  const url = process.env.DISCORD_WEBHOOK_URL;
  if (!url) return;

  const { color, label, emoji } = LEVELS[level];
  const now = Math.floor(Date.now() / 1000);

  const body = {
    username: 'Apple TV Bot',
    allowed_mentions: { parse: [] },
    flags: IS_COMPONENTS_V2,
    components: [
      {
        type: T.container,
        accent_color: color,
        components: [
          { type: T.textDisplay, content: `### ${emoji} ${label}\n${truncate(text)}` },
          { type: T.separator, divider: true, spacing: 1 },
          { type: T.textDisplay, content: `<t:${now}:R> · <t:${now}:f>` },
        ],
      },
    ],
  };

  await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => {});
}