# DC Nexus Pro (v2 SaaS)
Plataforma de trámites con arquitectura profesional: Express + Prisma/Postgres, JWT httpOnly, Zod, CSP estricta, Docker + Nginx.

## Requisitos
- Node.js 20+ y npm en el PATH (o usa Docker, ver abajo).
- PostgreSQL accesible en `DATABASE_URL` (por defecto `postgresql://postgres:postgres@localhost:5432/dc_nexus`).

## Arranque local
1) `cp .env.example .env` y cambia `JWT_*`, `DATABASE_URL`, dominios/CORS si aplica.
2) `npm install`
3) `npx prisma migrate dev --name init`
4) `npm run dev` (watch) o `npm run build && npm start` para prod.

## Endpoints clave
- Auth: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`, `GET /api/auth/csrf`.
- Requests: `POST /api/requests` (Zod + rate limit), `GET /api/requests/me`, `POST /api/requests/:id/voucher`, `PATCH /api/requests/:id/status` (admin), `GET /api/requests` (admin paginado).
- Admin: `GET /api/admin/metrics`.
- Health: `/health`, `/health/db`.

## Seguridad
- JWT en cookies httpOnly + CSRF double submit.
- CSP estricta, HSTS vía Nginx, rate limits, Pino logs.
- Passwords bcrypt, roles USER/ADMIN.

## Docker/Deploy
- `docker-compose up -d postgres`
- `npx prisma migrate deploy`
- `docker-compose up -d app nginx`
- Configurar certificados en `/etc/letsencrypt`. Edita `docker/nginx.conf` con tu dominio.

## Migración desde JSON
`npm run migrate:json` migra `database/users.json` y `requests.json` a Postgres.

## Frontend
- UI dark SaaS, componentes responsivos, estados de carga y badges de estado.
- Formularios consumen API con cookies (credentials include) y CSRF header.
