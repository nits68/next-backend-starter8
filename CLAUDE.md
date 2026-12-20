# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

```
npm run dev          # emits the Prisma contract, then starts dev server on http://localhost:3000
npm run build        # emits the Prisma contract, then production build
npm run start        # serve production build on :3000
npm run lint         # eslint
npm run lint:fix     # eslint --fix
npm run format       # prettier check (no write)
npm run format:fix   # prettier write
npm test             # vitest run (test:watch: vitest watch mode)
npm run db:emit      # prisma contract emit -> prisma/contract.json + contract.d.ts
npm run db:init      # create tables in an empty database and sign it
npm run db:update    # move a dev database to the current contract (--no-advance-ref: writes no migrations/ ref or snapshot)
npm run db:verify    # check the database against the contract
npm run db:sign      # sign the database with the current contract
npm run db:seed      # node --env-file=.env prisma/seed.ts (native TS type stripping)
npm run db:cleanup   # node --env-file=.env prisma/cleanup-sessions.ts: deletes expired Better Auth sessions
npm run db:drop      # node --env-file=.env prisma/drop.ts: drops ALL tables/enums in the public schema (asks, or --yes)
npm run db:studio    # Prisma Studio
```

Tests: Vitest (`vitest.config.ts`, `tests/*.test.ts`). They call the Route Handlers directly (no Next.js server), building `NextRequest` and the `params` Promise with `tests/helpers.ts`; protected endpoints get a Bearer token from `signIn()` (seed users `admin@pelda.hu` / `user@pelda.hu`), passed as the 4th `makeRequest()` argument. They run against a real database (`TEST_DATABASE_URL`, else `DATABASE_URL`); `tests/globalSetup.ts` runs `prisma/seed.ts` before and after the run, and test files run sequentially (`fileParallelism: false`). A test that deletes or changes rows must not break another file's expectations about the seed data: create its own row first. `tests.http` (VS Code REST Client, `{{baseUrl}}` from `.vscode/settings.json`) holds manual requests for every endpoint.

## Architecture

This is a minimal **backend-only** Next.js App Router starter: there are no pages, layouts, CSS or client code, only Route Handlers (`app/**/route.ts`). When extending it, follow the existing patterns rather than introducing new ones.

- **API routes**: the example resource lives under `app/api-examples/articles/` (`route.ts`: `GET`/`POST`; `[id]/route.ts`: `GET`/`PATCH`/`DELETE`; `search/route.ts`: `GET ?title=&author=`). Responses use `NextResponse.json()`. Dynamic `[id]` segments are read from `params` (a Promise) and must be a positive integer, otherwise 400; missing rows → 404. Route Handlers are not cached (Cache Components is intentionally off).
- **Auth**: Better Auth (`lib/auth.ts`, routes at `app/api/auth/[...all]/route.ts`): email + password with required email verification (`sendVerificationEmail` → `lib/email.ts`: nodemailer over `SMTP_*`, or logs to the console when `SMTP_HOST` is unset), `admin` plugin (`user.role`: `user` | `admin`, comma-separated if several) and `bearer` plugin (mobile clients send `Authorization: Bearer <token>` from the `set-auth-token` response header). It talks to the same database through its own `pg` Pool (the Better Auth Prisma adapter targets Prisma 5–7). Its tables (`user`, `session`, `account`, `verification`, camelCase columns, no `@map`) are modelled in `contract.prisma` so `db:update`/`db:verify` manage them; if you add Better Auth plugins that need new columns, add them there too. Guard handlers with `await requireUser(request)` / `await requireRole(request, "admin")` from `lib/requireAuth.ts` as the first line in the `try`; they throw `HttpError`, which `handleError`/`handleErrorZod` turn into 401/403. Needs `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` in `.env`.
- **Validation**: Zod 4 schemas in `lib/validations/<model>.ts`. Create schemas use `z.strictObject` (unknown body keys → 400 `unrecognized_keys`); update schemas are `createSchema.partial()`. Call `schema.parse(await request.json())` inside the `try`.
- **Error handling**: `lib/handleError.ts` — `HttpError` → its status (401/403), `SyntaxError` (bad JSON) → 400, `ZodError` → 400 with `z.flattenError`, any other `Error` → 400 with `message`/`sqlState`/`constraint`, anything else → 500. Wrap handler bodies in `try { … } catch (error) { return handleError(error); }`.
- **Database: Prisma 8 (release candidate), PostgreSQL only.** This is NOT Prisma 7: there is no `schema.prisma`, no `@prisma/client`, no `prisma generate`. Read the bundled skill in `.claude/skills/prisma-8/` (synced on `postinstall` by `prisma skills sync`) before writing Prisma code.
  - `prisma/contract.prisma` is the data contract (PSL, starts with `// use prisma-8`). After editing it run `npm run db:emit`; `prisma/contract.json` and `prisma/contract.d.ts` are generated, committed, and must not be edited by hand.
  - `prisma.config.ts` (root) configures the CLI: contract path, `postgres18` capabilities, `DATABASE_URL` from `.env` via `dotenv/config`, and `skills.agents: ["claude"]`.
  - `prisma/db.ts` exports the singleton `db` client (cached on `globalThis` in dev to survive HMR). Import it as `import { db } from "@/prisma/db"`. Never call `db.close()` in route handlers; only scripts such as `prisma/seed.ts` close it.
  - Queries go through `db.orm.public.<Model>` (Postgres namespace is always required), e.g. `db.orm.public.User.where({ id }).first()`, `.include("posts")`, `.orderBy((u) => u.id.asc()).limit(n).offset(n).all()`, `.create({...})`, `.where({ id }).updateFirst({...})` / `.deleteFirst()` (return `null` when no row matched).
  - `@prisma/orm-postgres` is listed in `serverExternalPackages` in `next.config.ts`.
- **Module system**: `package.json` has `"type": "module"`; `.ts` scripts run directly with Node's type stripping (that is why `allowImportingTsExtensions` is on and `prisma/seed.ts` imports `./db.ts`).
- **Path alias**: `@/*` maps to the repo root (see `tsconfig.json`), e.g. `@/prisma/db`, `@/lib/handleError`.
- **Env**: copy `.env.example` to `.env`; Next.js and the Prisma CLI both read `DATABASE_URL` from it. PostgreSQL 15+ is required.

## Dependency notes

- Prisma packages are pinned exactly (RC): `prisma` (CLI) `8.0.0-rc.45`, `@prisma/orm-*` `8.0.0-rc.29`. Bump them together.
- `better-auth` is pinned exactly. Its optional peer `prisma@^5–7` conflicts with Prisma 8, so `overrides` maps it to the project's own `prisma` (`"better-auth": { "prisma": "$prisma" }`); keep that until Better Auth accepts Prisma 8.
- `typescript` stays on `^5.9`: `typescript-eslint` does not support TS 6.1+/7 yet, and `@prisma/orm-postgres` needs ≥ 5.9.

## Code style (enforced by lint/format, not just convention)

- ESLint 10 flat config (`eslint.config.mjs`): `@eslint/js` recommended + `typescript-eslint` recommended + `eslint-config-prettier` + `eslint-plugin-simple-import-sort`. `eslint-config-next` is deliberately not used (no React/JSX here, and its react/jsx-a11y/import plugins do not officially support ESLint 10). Unused vars/args prefixed with `_` are allowed.
- Prettier (`prettier.config.mjs`): double quotes, semicolons, trailing commas, `printWidth: 100`, LF. Generated Prisma files and `.claude/` are ignored by both tools.
- Let editor format-on-save/lint-fix handle import ordering rather than hand-ordering.
