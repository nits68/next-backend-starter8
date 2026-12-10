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
npm run db:emit      # prisma contract emit -> prisma/contract.json + contract.d.ts
npm run db:init      # create tables in an empty database and sign it
npm run db:update    # move a dev database to the current contract
npm run db:verify    # check the database against the contract
npm run db:sign      # sign the database with the current contract
npm run db:seed      # node --env-file=.env prisma/seed.ts (native TS type stripping)
npm run db:drop      # node --env-file=.env prisma/drop.ts: drops ALL tables/enums in the public schema (asks, or --yes)
npm run db:studio    # Prisma Studio
```

There is no test suite/framework configured in this repo currently. `tests.http` (VS Code REST Client, `{{baseUrl}}` from `.vscode/settings.json`) holds manual requests for every endpoint.

## Architecture

This is a minimal **backend-only** Next.js App Router starter: there are no pages, layouts, CSS or client code, only Route Handlers (`app/**/route.ts`). When extending it, follow the existing patterns rather than introducing new ones.

- **API routes**: the example resource lives under `app/api-examples/articles/` (`route.ts`: `GET`/`POST`; `[id]/route.ts`: `GET`/`PATCH`/`DELETE`; `search/route.ts`: `GET ?title=&author=`). Responses use `NextResponse.json()`. Dynamic `[id]` segments are read from `params` (a Promise) and must be a positive integer, otherwise 400; missing rows → 404. Route Handlers are not cached (Cache Components is intentionally off).
- **Validation**: Zod 4 schemas in `lib/validations/<model>.ts`. Create schemas use `z.strictObject` (unknown body keys → 400 `unrecognized_keys`); update schemas are `createSchema.partial()`. Call `schema.parse(await request.json())` inside the `try`.
- **Error handling**: `lib/handleError.ts` — `SyntaxError` (bad JSON) → 400, `ZodError` → 400 with `z.flattenError`, any other `Error` → 400 with `message`/`sqlState`/`constraint`, anything else → 500. Wrap handler bodies in `try { … } catch (error) { return handleError(error); }`.
- **Database: Prisma 8 (release candidate), PostgreSQL only.** This is NOT Prisma 7: there is no `schema.prisma`, no `@prisma/client`, no `prisma generate`. Read the bundled skill in `.claude/skills/prisma-8/` (synced on `postinstall` by `prisma skills sync`) before writing Prisma code.
  - `prisma/contract.prisma` is the data contract (PSL, starts with `// use prisma-8`). After editing it run `npm run db:emit`; `prisma/contract.json` and `prisma/contract.d.ts` are generated, committed, and must not be edited by hand.
  - `prisma.config.ts` (root) configures the CLI: contract path, `postgres18` capabilities, `DATABASE_URL` from `.env` via `dotenv/config`, and `skills.agents: ["claude"]`.
  - `prisma/db.ts` exports the singleton `db` client (cached on `globalThis` in dev to survive HMR). Import it as `import { db } from "@/prisma/db"`. Never call `db.close()` in route handlers; only scripts such as `prisma/seed.ts` close it.
  - Queries go through `db.orm.public.<Model>` (Postgres namespace is always required), e.g. `db.orm.public.User.where({ id }).first()`, `.include("posts")`, `.orderBy((u) => u.id.asc()).limit(n).offset(n).all()`, `.create({...})`, `.where({ id }).update({...})` / `.delete()` (return `null` when no row matched).
  - `@prisma/orm-postgres` is listed in `serverExternalPackages` in `next.config.ts`.
- **Module system**: `package.json` has `"type": "module"`; `.ts` scripts run directly with Node's type stripping (that is why `allowImportingTsExtensions` is on and `prisma/seed.ts` imports `./db.ts`).
- **Path alias**: `@/*` maps to the repo root (see `tsconfig.json`), e.g. `@/prisma/db`, `@/lib/handleError`.
- **Env**: copy `.env.example` to `.env`; Next.js and the Prisma CLI both read `DATABASE_URL` from it. PostgreSQL 15+ is required.

## Dependency / install notes

- `npm i` is expected to finish with **no warnings and 0 vulnerabilities**. Keep it that way:
  - `overrides.rolldown-plugin-dts` (`^0.30.5`) removes the deprecated `yuku-*` packages pulled in by `prisma` → `@prisma/composer-prisma-cloud` → `tsdown`.
  - Known, accepted exception: `npm warn deprecated dts-resolver@3.0.0`. Every `rolldown-plugin-dts` that works with `rolldown@1.2.x` depends on it; 0.31.0 drops it but needs `rolldown@^1.5.0`, while `tsdown@0.22.14` (`~1.2.0`) and `alchemy` (`1.2.16`) pin 1.2. Do not bump the override to 0.31 (ERESOLVE peer warning). It goes away when Prisma updates `tsdown`.
  - `overrides.tar` lifts the vulnerable `tar@7` under `@vercel/nft` → `@mapbox/node-pre-gyp`.
  - `allowScripts.esbuild` approves esbuild's postinstall (npm 12 blocks unlisted install scripts and warns).
- Prisma packages are pinned exactly (RC): `prisma` (CLI) `8.0.0-rc.42`, `@prisma/orm-*` `8.0.0-rc.28`. Bump them together.
- `typescript` stays on `^5.9`: `typescript-eslint` does not support TS 6.1+/7 yet, and `@prisma/orm-postgres` needs ≥ 5.9.

## Code style (enforced by lint/format, not just convention)

- ESLint 10 flat config (`eslint.config.mjs`): `@eslint/js` recommended + `typescript-eslint` recommended + `eslint-config-prettier` + `eslint-plugin-simple-import-sort`. `eslint-config-next` is deliberately not used (no React/JSX here, and its react/jsx-a11y/import plugins do not officially support ESLint 10). Unused vars/args prefixed with `_` are allowed.
- Prettier (`prettier.config.mjs`): double quotes, semicolons, trailing commas, `printWidth: 100`, LF. Generated Prisma files and `.claude/` are ignored by both tools.
- Let editor format-on-save/lint-fix handle import ordering rather than hand-ordering.
