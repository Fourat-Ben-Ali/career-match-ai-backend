# CareerMatch AI backend

NestJS REST API using PostgreSQL and TypeORM. Contracts and feature status are
tracked in the repository-root [backend-backlog.md](../backend-backlog.md).

## Configuration

Copy `.env.example` to `.env` and set values for your environment. Do not commit
`.env` or production credentials. Database schema changes are applied only by
explicit migrations; TypeORM schema synchronization is disabled.

```powershell
npm install
npm run migration:run
npm run start:dev
```

The API is served under `/api/v1` (the Nest starter root `GET /` remains
available). `GET /api/v1/health` is a liveness endpoint.

## Validation

```powershell
npm run build
npm test -- --runInBand
npm run test:e2e
```

The e2e suite requires a disposable PostgreSQL database configured by
`DATABASE_URL`. SMTP delivery is configured with `SMTP_HOST`, `SMTP_PORT`,
`SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, and `FRONTEND_URL`.
