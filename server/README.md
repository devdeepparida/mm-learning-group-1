# CareQueue Server — Patient Check-in Queue API (CRA-189)

Node.js + Express + PostgreSQL/Prisma backend for the check-in/queue
feature. See `docs/architecture.md` and `docs/impl-plan.md` for the design
and task breakdown this implements.

## Setup

1. `npm install`
2. Copy `.env.example` to `.env` and fill in real values:
   - `DATABASE_URL` — a PostgreSQL connection string.
   - `INTERNAL_API_KEY` — shared secret required in the
     `X-Internal-Api-Key` header for `POST /queues/:queueId/advance`.
   - `FRONTEND_ORIGIN` — the origin allowed by CORS (defaults to the Vite
     dev server, `http://localhost:5173`).
3. Run migrations against your Postgres instance: `npm run prisma:migrate`
   (dev) or `npm run prisma:deploy` (CI/prod, applies existing migrations
   without prompting).
4. Seed stub appointment data for local/dev/test use: `npm run seed`.
5. Start the API: `npm run dev` (listens on `PORT`, default `4000`).

## Tests

`npm test` runs the Jest unit/route test suite (all Prisma access is
mocked — no live database is required to run these tests).

## Known local-environment limitation (Step 5 implementation)

No PostgreSQL instance (and no Docker) was available in the environment
this backend was implemented and tested in. As a result:

- The Prisma schema and the initial migration SQL (including the manually
  added `WHERE status = 'waiting'` partial unique index enforcing AC4)
  were validated with `npx prisma validate` / `npx prisma generate`, but
  **the migration has not been applied against a real database** and
  `npm run seed` has not actually been run end-to-end.
- All service/route logic was unit-tested with a mocked Prisma client
  (see `src/**/*.test.js`), and the Express app was booted and manually
  exercised via `curl` — routing, CORS, the internal API key middleware,
  and the centralized error handler (no stack traces leaked to the
  client) were all confirmed working. DB-dependent requests correctly
  fail closed with a generic 500 in this environment, as expected without
  a reachable database.
- Before deploying or running full integration/QA testing, provision a
  real PostgreSQL database, point `DATABASE_URL` at it, run
  `npm run prisma:migrate`, `npm run seed`, and re-run the six acceptance
  criteria end-to-end.
