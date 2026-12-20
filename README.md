# Next.js-backend-starter

Csak backend API-k készítésére szolgáló Next.js (App Router) sablon **Prisma 8 (release candidate)** ORM-mel, **PostgreSQL** adatbázishoz.
Nincsenek benne oldalak, layout, CSS vagy kliensoldali kód – kizárólag Route Handler-ek (`app/**/route.ts`).

| Eszköz      | Verzió                                                            |
| ----------- | ----------------------------------------------------------------- |
| Node.js     | 22.18+ / 24.11+ / 26+ (a Prisma 8 követelménye)                   |
| Next.js     | 16.5.3                                                            |
| Prisma      | CLI `8.0.0-rc.45`, ORM `@prisma/orm-postgres@8.0.0-rc.29`         |
| PostgreSQL  | 15 vagy újabb (a contract `postgres18` képességekre van hangolva) |
| ESLint      | ^10 (flat config, `typescript-eslint`)                            |
| TypeScript  | ^5.9                                                              |
| Better Auth | 1.7.31 (hitelesítés, szerepkörök)                                 |

## 1. Telepítés, indítás

```
npm i
```

Az `npm i` után a `postinstall` legenerálja a Next.js route típusokat (`next typegen`), és a `.claude/skills` mappába szinkronizálja a Prisma 8 agent skill-eket (Claude Code-hoz).

Adatbázis-kapcsolat: másold le a `.env.example` állományt `.env` néven, és írd át a `DATABASE_URL`-t:

```
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/mydb"
```

A hitelesítéshez (Better Auth) egy legalább 32 karakteres, véletlen titok és az API címe is kell a `.env`-be:

```
BETTER_AUTH_SECRET="<véletlen titok>"
BETTER_AUTH_URL="http://localhost:3000"
```

Véletlen titok előállítása:

```
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Táblák létrehozása egy üres adatbázisban, majd mintaadatok (szerzők, cikkek és két felhasználó, lásd [6. fejezet](#6-hitelesítés-és-szerepkörök-better-auth)):

```
npm run db:init
npm run db:seed
```

Fejlesztői szerver: http://localhost:3000

```
npm run dev
```

## 2. Projekt felépítése

```
app/api/auth/[...all]/route.ts  Better Auth végpontok (/api/auth/...): regisztráció, belépés, session, admin
app/api-examples/articles/
  route.ts                 GET (szerzővel együtt), POST (bejelentkezés kell)
  [id]/route.ts            GET (szerzővel együtt), PATCH (bejelentkezés kell), DELETE (admin kell)
  search/route.ts          GET ?title=&author= – keresés az 1:N kapcsolat mindkét oldalára
app/api-examples/me/route.ts  GET: a bejelentkezett felhasználó és belépési módjai
lib/
  auth.ts                  Better Auth konfiguráció (e-mail + jelszó megerősítéssel, szerepkörök, Bearer token)
  email.ts                 levélküldés (nodemailer, SMTP nélkül a konzolra ír)
  requireAuth.ts           requireUser / requireRole: 401 / 403 a Route Handlerekben
  handleError.ts           közös hibakezelés (401/403, hibás JSON, Zod és adatbázis hiba → JSON válasz)
  validations/article.ts   Zod sémák a kérés törzséhez (ismeretlen mező esetén hiba)
prisma/
  contract.prisma          adatszerződés (modellek) – EZT szerkeszd
  contract.json / .d.ts    generált állományok (npm run db:emit), commitold őket
  db.ts                    Prisma kliens (singleton): import { db } from "@/prisma/db"
  seed.ts                  mintaadatok (szerzők, cikkek, felhasználók)
  drop.ts                  az adatbázis összes táblájának törlése
  cleanup-sessions.ts      a lejárt Better Auth sessionök törlése (npm run db:cleanup)
prisma.config.ts           Prisma CLI konfiguráció (contract helye, DATABASE_URL)
help/                      tanulói segédletek (Prisma 8, PostgreSQL, Zod, Vitest, Better Auth)
tests/                     automatikus végponttesztek (Vitest): a route handlereket közvetlenül hívják
vitest.config.ts           Vitest konfiguráció (@/ alias, teszt adatbázis, seed előtte/utána)
tests.http                 tesztkérések a VS Code REST Client bővítményhez
```

## 3. Prisma 8 röviden

A Prisma 8 **nem** a megszokott Prisma 7: nincs `schema.prisma`, `@prisma/client` és `prisma generate`.
A modelleket a `prisma/contract.prisma` írja le, ebből a `prisma contract emit` állítja elő a `contract.json` és `contract.d.ts` állományokat.
A `dev` és `build` scriptek ezt automatikusan lefuttatják (`predev`, `prebuild`).

```prisma
// use prisma-8

model Author {
  id        Int       @id @default(autoincrement())
  email     String    @unique
  name      String?
  articles  Article[]
  createdAt DateTime  @default(now()) @map("created_at")
  updatedAt DateTime  @onCreate(now()) @onUpdate(now()) @map("updated_at")
  @@map("author")
}
```

Lekérdezések (PostgreSQL-en mindig kell a séma/namespace: `db.orm.public.<Model>`):

```ts
import { db } from "@/prisma/db";

const authors = await db.orm.public.Author.orderBy((a) => a.id.asc())
  .limit(20)
  .all();
const author = await db.orm.public.Author.include("articles").where({ id }).first(); // vagy null
const created = await db.orm.public.Author.create({ email, name });
const updated = await db.orm.public.Author.where({ id }).updateFirst({ name }); // vagy null
const deleted = await db.orm.public.Author.where({ id }).deleteFirst(); // vagy null
```

Munkafolyamat a modell módosítása után:

```
npm run db:emit      # contract.json + contract.d.ts újragenerálása
npm run db:update    # fejlesztői adatbázis igazítása a contracthoz
npm run db:verify    # adatbázis ↔ contract ellenőrzés
```

Éles adatbázishoz migrációkat érdemes használni (`npx prisma migration plan`, `npx prisma db migrate`). A `db init` a `migrations/` mappába ír (refs, snapshotok) – valódi projektben ezt is commitold. Az `npm run db:update` a `--no-advance-ref` kapcsolóval fut, ezért nem ír a `migrations/` mappába.

## 4. Scriptek

| Script              | Leírás                                                                                          |
| ------------------- | ----------------------------------------------------------------------------------------------- |
| `npm run dev`       | contract emit + fejlesztői szerver (:3000)                                                      |
| `npm run build`     | contract emit + production build                                                                |
| `npm run start`     | production szerver (:3000)                                                                      |
| `npm run lint`      | ESLint (`lint:fix` javítással)                                                                  |
| `npm run format`    | Prettier ellenőrzés (`format:fix` javítással)                                                   |
| `npm test`          | Vitest tesztek (`test:watch`: figyelő mód)                                                      |
| `npm run db:emit`   | `prisma contract emit`                                                                          |
| `npm run db:init`   | táblák létrehozása üres adatbázisban                                                            |
| `npm run db:update` | fejlesztői adatbázis igazítása a contracthoz                                                    |
| `npm run db:verify` | adatbázis ellenőrzése a contracthoz                                                             |
| `npm run db:sign`   | adatbázis megjelölése a jelenlegi contracttal                                                   |
| `npm run db:seed`   | minden tábla kiürítése (a felhasználók, sessionök is), majd mintaadatok (`node prisma/seed.ts`) |
| `npm run db:drop`   | az összes tábla törlése (`prisma/drop.ts`)                                                      |
| `npm run db:studio` | Prisma Studio a böngészőben                                                                     |

## 5. Tesztek (Vitest)

```bash
npm test             # összes teszt egyszer
npm run test:watch   # figyelő mód: módosításkor újrafut
```

- A `tests/*.test.ts` állományok a route handlereket (`GET`, `POST`, `PATCH`, `DELETE`) **közvetlenül hívják**, nem kell hozzá futó Next.js szerver. A kérést (`NextRequest`) és a dinamikus `params`-t a `tests/helpers.ts` állítja elő.
- A tesztek **valódi adatbázison** futnak: a `TEST_DATABASE_URL`-en, ha meg van adva (környezeti változó vagy `.env`), különben a `DATABASE_URL`-en.
- A tesztek előtt és után a `prisma/seed.ts` fut (`TRUNCATE` + mintaadatok), így a tesztek mindig ismert állapotból indulnak, és a végén az adatok visszaállnak. **Éles adatbázison soha ne futtasd!**
- A védett végpontokhoz a `signIn()` helper (`tests/helpers.ts`) a seed felhasználóival bejelentkezik, és a kapott tokent a `makeRequest()` negyedik paramétereként `Authorization: Bearer` fejlécbe teszi. A `tests/auth.test.ts` a bejelentkezést, a 401-es és a 403-as választ mutatja be.
- Bemutatott lehetőségek: `toMatchObject` (részleges egyezés), `expect.any()`, `toHaveProperty` (van-e ilyen kulcs), `it.each` (több bemenet), előkészítés közvetlenül az ORM-mel (`db.orm…create`).

## 6. Hitelesítés és szerepkörök (Better Auth)

A [Better Auth](https://better-auth.com) e-mail + jelszavas belépést (e-mail-megerősítéssel) és szerepköröket ad. A felhasználók és a sessionök a saját adatbázisodban vannak (`user`, `session`, `account`, `verification` táblák). Ezek a táblák a `prisma/contract.prisma`-ban is szerepelnek, így a `db:init` / `db:update` hozza létre őket, a `db:verify` ellenőrzi őket, és az ORM-ből is elérhetők (`db.orm.public.User`).

**Végpontok** (`app/api/auth/[...all]/route.ts`, a teljes lista a Better Auth dokumentációjában):

| Végpont                         | Leírás                                                      |
| ------------------------------- | ----------------------------------------------------------- |
| `POST /api/auth/sign-up/email`  | regisztráció `{ email, password, name }`, szerepkör: `user` |
| `GET /api/auth/verify-email`    | e-mail cím megerősítése (a levélben kapott link)            |
| `POST /api/auth/sign-in/email`  | bejelentkezés `{ email, password }` (csak megerősített cím) |
| `GET /api/auth/get-session`     | a bejelentkezett felhasználó és a session                   |
| `POST /api/auth/sign-out`       | kijelentkezés                                               |
| `POST /api/auth/admin/set-role` | szerepkör módosítása `{ userId, role }` (csak admin)        |

**Kliensek:** a böngésző cookie-t kap. A mobilalkalmazás (vagy bármely cookie-t nem kezelő kliens) a bejelentkezés válaszának `set-auth-token` fejlécéből kapja a tokent, és a további kérésekben `Authorization: Bearer <token>` fejlécként küldi vissza (`bearer` plugin).

**Védelem a Route Handlerben** (`lib/requireAuth.ts`), a `try` blokk elején:

```ts
await requireUser(request); // 401, ha nincs érvényes session
await requireRole(request, "admin"); // 401, ha nincs session; 403, ha nem admin
```

A dobott `HttpError`-t a `handleError` / `handleErrorZod` alakítja `401` / `403` válasszá. A mintavégpontokban: a `GET` kérések nyilvánosak, a `POST` és a `PATCH` bejelentkezést, a `DELETE` `admin` szerepkört kér.

**Minta felhasználók** (`prisma/seed.ts`, csak fejlesztéshez és a tesztekhez):

| E-mail           | Jelszó       | Szerepkör |
| ---------------- | ------------ | --------- |
| `admin@pelda.hu` | `Admin1234!` | `admin`   |
| `user@pelda.hu`  | `User1234!`  | `user`    |

Megjegyzések:

- A szerepkört regisztrációkor nem lehet megadni (400), csak egy admin állíthatja be (`/api/auth/admin/set-role`).
- Regisztráció után az e-mail címet meg kell erősíteni. A megerősítő levél SMTP beállítás nélkül a `npm run dev` terminál kimenetébe kerül (`lib/email.ts`, `SMTP_*` változók a `.env.example`-ben).
- A Better Auth Prisma adaptere a Prisma 5–7-es `@prisma/client`-re épül, ezért itt nem használjuk: a Better Auth egy `pg` Pool-on át éri el ugyanazt az adatbázist. Ezért van a `package.json` `overrides` részében a `"better-auth": { "prisma": "$prisma" }` bejegyzés: a Better Auth opcionális `prisma` peer függősége így a projekt Prisma 8 verzióját fogadja el.
- Vercelen a `BETTER_AUTH_SECRET` és a `BETTER_AUTH_URL` (a saját domain) környezeti változót is be kell állítani.
- Expo (React Native) klienshez a Better Auth `@better-auth/expo` csomagja ad kész megoldást.
- Részletes tanulói segédlet: [help/BETTER-AUTH.md](help/BETTER-AUTH.md).

## 7. Ajánlott VS Code bővítmények

A `.vscode/extensions.json` alapján a VS Code megnyitáskor felajánlja őket:

| Bővítmény                             | Mire jó                                               |
| ------------------------------------- | ----------------------------------------------------- |
| `dbaeumer.vscode-eslint`              | ESLint hibák jelzése, javítás mentéskor               |
| `esbenp.prettier-vscode`              | Prettier formázás mentéskor                           |
| `yoavbls.pretty-ts-errors`            | olvashatóbb TypeScript hibaüzenetek                   |
| `Prisma.prisma`                       | `.prisma` szintaxis-kiemelés                          |
| `ms-ossdata.vscode-pgsql`             | PostgreSQL kapcsolat, táblák böngészése, SQL futtatás |
| `humao.rest-client`                   | a `tests.http` kérések futtatása VS Code-ból          |
| `mikestead.dotenv`                    | `.env` szintaxis-kiemelés                             |
| `abdulowhab.json-to-ts-type`          | JSON válaszból TypeScript típus                       |
| `shd101wyy.markdown-preview-enhanced` | Markdown előnézet                                     |

> A `Prisma.prisma` bővítmény a Prisma 7-es sémanyelvre készült; a Prisma 8-specifikus elemeket (pl. `@onCreate`, `@onUpdate`) hibának jelölheti. A Prisma 8 saját formázója: `npx prisma contract format`.

## 8. Mi maradt ki a frontend sablonhoz képest, és miért

- Oldalak, layout, `globals.css`, `public/`, favicon – nincs felhasználói felület.
- Tailwind CSS, daisyUI, `prettier-plugin-tailwindcss`, lucide-react, react-hot-toast, Zustand, axios, Day.js – frontendes vagy itt felesleges csomagok (dátumokhoz a Prisma `DateTime` JavaScript `Date`-et ad vissza).
- `eslint-config-next` – React/JSX szabályai itt nem kellenek, és az általa használt `eslint-plugin-react`/`jsx-a11y`/`import` hivatalosan még nem támogatja az ESLint 10-et.
- `cacheComponents`, `partialPrefetching`, `images.unoptimized` – oldalakhoz kapcsolódó beállítások.

A `react` és `react-dom` a Next.js kötelező peer függősége, ezért maradt.

## 9. Linkek, dokumentációk

- [Next.js – Route Handlers](https://nextjs.org/docs/app/getting-started/route-handlers)
- [Prisma 8 (ORM) dokumentáció](https://docs.prisma.io/docs/orm/v8)
- [Better Auth dokumentáció](https://better-auth.com/docs)
- [Prisma CLI](https://github.com/prisma/prisma-cli/blob/main/docs/README.md)
- [PostgreSQL](https://www.postgresql.org/docs/)
- [typescript-eslint](https://typescript-eslint.io/)
- [TypeScript](https://www.typescriptlang.org/)
- [MDN – Response.json()](https://developer.mozilla.org/en-US/docs/Web/API/Response/json_static)
