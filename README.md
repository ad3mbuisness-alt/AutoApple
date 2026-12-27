# AutoApple

Projet importé depuis l'archive AppPayBotSnap+.

## Important

Le fichier `.env` n'a **pas** été inclus dans le dépôt car il contient des secrets (mots de passe, tokens, webhooks).

Créez un fichier `.env` localement avec vos propres valeurs :

```
DB_PASS=...
DATABASE_URL=postgres://postgres:...@db:5432/bot
REDIS_URL=...
PROXY_URL=...
PROXY_USER=...
PROXY_PASS=...
SITE_BASE=...
SITE_TOKEN=...
DISCORD_WEBHOOK_URL=...
PORT=3000
```

## Structure

- `src/` : code TypeScript (API, worker, flow, etc.)
- `site/` : scripts côté site
- `sql/` : initialisation base de données
- `docker-compose.yml` : services (Postgres, Redis, worker, API, Caddy)
- `index.html` : page frontend

## Démarrage

```bash
cp .env.example .env   # ou créez .env manuellement
docker compose up -d --build
```
