# Deployment, Backup & Recovery Guide

## 1. Environment Configuration

- Backend (`backend/.env`):
  - `DATABASE_URL`: PostgreSQL connection string (`postgresql://...`)
  - `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`: 32+ character cryptographically random secrets
  - `FRONTEND_URL`: Comma-separated allowed CORS origins (e.g., `https://estatehub.example.com`)
  - `PUBLIC_API_URL`: Public origin of the API for uploaded media links
  - `EMAIL_PROVIDER`: Set to `resend` in production with `RESEND_API_KEY` and `EMAIL_FROM` (use `console` in local development)
  - `SUPER_ADMIN_EMAIL` & `SUPER_ADMIN_PASSWORD` (20+ chars): Optional bootstrap credentials for `npm run prisma:seed`
- Frontend (`frontend/.env.local`):
  - `NEXT_PUBLIC_API_URL`: Express API URL
  - `NEXT_PUBLIC_SITE_URL`: Canonical public URL for sitemap, robots, and Open Graph metadata
  - `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`: Optional Google Maps Embed API key

## 2. Docker Compose Production Deployment

```bash
export POSTGRES_PASSWORD="<strong-db-password>"
export JWT_ACCESS_SECRET="<64-char-random-hex>"
export JWT_REFRESH_SECRET="<64-char-random-hex>"
docker compose up -d --build
```

Run database seed once on initial deployment:

```bash
docker compose exec backend npm run prisma:seed
```

## 3. PostgreSQL Backup & Recovery

### Automated Backup (`pg_dump`)

```bash
pg_dump "$DATABASE_URL" --format=custom --no-owner --file="backup_$(date +%Y%m%d_%H%M%S).dump"
```

### Restore (`pg_restore`)

```bash
pg_restore --clean --if-exists --no-owner --dbname="$DATABASE_URL" backup_YYYYMMDD_HHMMSS.dump
```

### Migration Rollback

A reversible SQL rollback script for the platform upgrade migration is maintained at `backend/prisma/rollback_platform_upgrade.sql`. Always take a `pg_dump` snapshot before applying or rolling back migrations.
