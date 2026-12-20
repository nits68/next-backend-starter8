# Better Auth: bejelentkezés és jogosultságok a backendben

Tanulói segédlet a [Better Auth](https://better-auth.com) hitelesítési könyvtárhoz: e-mail +
jelszavas belépés e-mail-megerősítéssel, szerepkörök. A példák a projektben használt
`better-auth@1.7.31` verzióval készültek, a kéréseket és a válaszokat a futó szerveren kipróbáltuk.

## 1. Mire jó?

Eddig bárki meghívhatta bármelyik végpontot. A valódi alkalmazásokban két kérdésre kell választ
adni:

| Fogalom                          | Kérdés                        | Hibás válasz | A projektben              |
| -------------------------------- | ----------------------------- | ------------ | ------------------------- |
| **hitelesítés** (authentication) | Ki vagy? Be vagy jelentkezve? | `401`        | `requireUser(request)`    |
| **jogosultság** (authorization)  | Szabad ezt megcsinálnod?      | `403`        | `requireRole(request, …)` |

A Better Auth elvégzi a nehéz és biztonsági szempontból kényes részeket:

- regisztráció, be- és kijelentkezés végpontjai (`/api/auth/...`);
- a jelszavak **hash-elése** (az adatbázisba sosem kerül a jelszó maga);
- a **session** (munkamenet) kezelése: létrehozás, lejárat, meghosszabbítás, visszavonás;
- az **e-mail cím megerősítése** (megerősítő levél linkkel);
- szerepkörök és admin műveletek (`admin` plugin);
- token alapú belépés mobilalkalmazásoknak (`bearer` plugin).

A felhasználók és a sessionök **a saját adatbázisodban** vannak, nem egy külső szolgáltatónál.

## 2. Telepítés (új projektben)

A sablonban a Better Auth **már telepítve és beállítva** van. Új projektben ezek a lépések kellenek:

```bash
npm install better-auth pg nodemailer
npm install -D @types/pg @types/nodemailer
```

A `nodemailer` csak az e-mail küldéshez kell (11. pont). A `.env`-be két kötelező változó kerül:

```bash
BETTER_AUTH_SECRET="<legalább 32 karakteres véletlen szöveg>"
BETTER_AUTH_URL="http://localhost:3000"
```

| Változó              | Mire kell?                                                                |
| -------------------- | ------------------------------------------------------------------------- |
| `BETTER_AUTH_SECRET` | ezzel írja alá a tokeneket és a sütiket; aki ismeri, hamisíthat sessiont! |
| `BETTER_AUTH_URL`    | az API nyilvános címe (Vercelen a saját domain, pl. `https://...app`)     |

Opcionális változók (a `.env.example` leírja őket):

| Változó                                    | Mire kell?                                     |
| ------------------------------------------ | ---------------------------------------------- |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, ... | levélküldés; nélküle a levél a konzolra íródik |

Véletlen titkot így generálhatsz:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

> A `.env` fájlt **soha** ne töltsd fel GitHubra (a `.gitignore` kizárja). A `.env.example`-be csak
> helyőrző kerüljön.

## 3. A beállítás két fájlja

**`lib/auth.ts`**: a Better Auth szerver konfigurációja.

```ts
import { betterAuth } from "better-auth";
import { admin, bearer } from "better-auth/plugins";
import { Pool } from "pg";

export const auth = betterAuth({
  database: new Pool({ connectionString: process.env["DATABASE_URL"] }),
  emailAndPassword: { enabled: true, requireEmailVerification: true },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({ to: user.email, subject: "E-mail cím megerősítése", text: url });
    },
  },
  plugins: [admin({ defaultRole: "user", adminRoles: ["admin"] }), bearer()],
});
```

(Rövidített változat; a teljes, megjegyzésekkel ellátott kód a `lib/auth.ts`-ben van.)

| Beállítás                   | Jelentés                                                                   |
| --------------------------- | -------------------------------------------------------------------------- |
| `database: new Pool(...)`   | a Better Auth egy `pg` kapcsolatkészleten át éri el ugyanazt az adatbázist |
| `emailAndPassword`          | e-mail + jelszavas regisztráció és belépés                                 |
| `emailVerification`         | a megerősítő levél küldése és a megerősítés utáni viselkedés (11. pont)    |
| `admin({ defaultRole, … })` | szerepkörök (`user` / `admin`) és admin végpontok                          |
| `bearer()`                  | a session tokenje `Authorization: Bearer ...` fejlécben is küldhető        |

> Miért `pg` Pool, és miért nem a Prisma? A Better Auth Prisma adaptere a Prisma 5–7-es
> `@prisma/client`-re épül, a projekt pedig Prisma 8-at használ. A két könyvtár ugyanazt az
> adatbázist használja, csak külön kapcsolaton.

**`app/api/auth/[...all]/route.ts`**: egyetlen Route Handler az összes `/api/auth/...` végponthoz.

```ts
import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/lib/auth";

export const { GET, POST } = toNextJsHandler(auth);
```

A `[...all]` egy **catch-all** szegmens: a `/api/auth/sign-in/email`, a `/api/auth/get-session` és
minden más `/api/auth/` alatti út ide fut be, a Better Auth pedig maga dönti el, mi a teendő.

## 4. A négy tábla

A Better Auth négy táblát használ. Ezek a `prisma/contract.prisma`-ban is szerepelnek, így a
`db:init` / `db:update` hozza létre őket, és az ORM-ből is elérhetők (`db.orm.public.User`).

| Tábla          | Mit tárol?                     | Fontos mezők                                    |
| -------------- | ------------------------------ | ----------------------------------------------- |
| `user`         | **ki** a felhasználó           | `id`, `name`, `email`, `role`, `banned`         |
| `account`      | **hogyan** léphet be           | `userId`, `providerId`, `accountId`, `password` |
| `session`      | **éppen be van-e jelentkezve** | `token`, `userId`, `expiresAt`, `ipAddress`     |
| `verification` | rövid életű, egyszeri adatok   | `identifier`, `value`, `expiresAt`              |

- A **jelszó nem a `user` táblában van**, hanem az `account`-ban, hash-elve (`scrypt`). Így egy
  felhasználónak több belépési módja is lehet (pl. jelszó és egy külső szolgáltató), mindegyik egy
  `account` sor.
- Minden bejelentkezés **új `session` sort** hoz létre. Két eszközről belépve két sor lesz.
- E-mail + jelszavas felhasználónál az `account` sor `providerId` értéke `credential`.
- A `verification` táblába például a jelszó-visszaállítás írna. Az e-mail-megerősítő link tokenje
  viszont **nem** kerül adatbázisba: az egy aláírt JWT, amelyet a szerver a titokkal ellenőriz.
- A `session` és az `account` `onDelete: Cascade`-del kapcsolódik a `user`-hez: a felhasználó
  törlésekor ezek is törlődnek.

> Ha később olyan Better Auth plugint kapcsolsz be, amely új oszlopot kér, azt a
> `contract.prisma`-ba is fel kell venni, majd `npm run db:emit` és `npm run db:update`.

## 5. A folyamat lépésről lépésre

```text
  kliens                                  szerver                         adatbázis
    │ POST /api/auth/sign-in/email          │                                 │
    │ { email, password } ────────────────► │ user + account keresése ──────► │
    │                                       │ jelszó hash összevetése         │
    │                                       │ új session sor ───────────────► │
    │ ◄──────── 200 + token (fejléc, süti)  │                                 │
    │                                       │                                 │
    │ POST /api-examples/articles           │                                 │
    │ Authorization: Bearer <token> ──────► │ requireUser: session keresése ─► │
    │                                       │ lejárt? → 401                   │
    │ ◄──────────────────── 201 Created     │ cikk mentése ─────────────────► │
    │                                       │                                 │
    │ POST /api/auth/sign-out ────────────► │ session sor törlése ──────────► │
    │ ◄──────────── { "success": true }     │ a token többé nem érvényes      │
```

## 6. A végpontok kipróbálása

A kérések a `tests.http` fájlban is megvannak (VS Code REST Client bővítmény).

**Bejelentkezés:**

```http
POST {{baseUrl}}/api/auth/sign-in/email
Content-Type: application/json

{ "email": "user@pelda.hu", "password": "User1234!" }
```

A válasz (rövidítve):

```text
HTTP/1.1 200 OK
set-auth-token: <TOKEN>
set-cookie: better-auth.session_token=<...>; Max-Age=604800; Path=/; HttpOnly; SameSite=Lax

{ "redirect": false, "token": "<TOKEN>",
  "user": { "id": "seed-user", "name": "Felhasználó", "email": "user@pelda.hu", "role": "user", ... } }
```

A tokent a további kérések `Authorization` fejlécében kell visszaküldeni. A REST Client a
`# @name loginUser` névvel elmentett válaszból át tudja venni:

```http
GET {{baseUrl}}/api/auth/get-session
Authorization: Bearer {{loginUser.response.headers.set-auth-token}}
```

**A legfontosabb végpontok:**

| Végpont                        | Törzs / paraméter           | Válasz                           |
| ------------------------------ | --------------------------- | -------------------------------- |
| `POST /api/auth/sign-up/email` | `{ email, password, name }` | `200`, `{ token: null, user }`   |
| `POST /api/auth/sign-in/email` | `{ email, password }`       | `200`, `{ token, user }`         |
| `GET /api/auth/get-session`    | –                           | `{ session, user }`, vagy `null` |
| `POST /api/auth/sign-out`      | –                           | `{ "success": true }`            |

> A `get-session` token nélkül **nem** hibát ad, hanem `200`-as választ `null` törzzsel. Azt, hogy a
> saját végpontod `401`-et adjon, a `requireUser` intézi (7. pont).

**Hibás kérések** (valódi válaszok):

| Eset                                   | Státusz | `code`                                  |
| -------------------------------------- | ------- | --------------------------------------- |
| rossz e-mail vagy jelszó               | `401`   | `INVALID_EMAIL_OR_PASSWORD`             |
| 8 karakternél rövidebb jelszó          | `400`   | `PASSWORD_TOO_SHORT`                    |
| megerősítetlen e-mail címmel belépés   | `403`   | `EMAIL_NOT_VERIFIED`                    |
| `role` mező a regisztrációban          | `400`   | `FIELD_NOT_ALLOWED`                     |
| admin végpont nem admin felhasználóval | `403`   | pl. `YOU_ARE_NOT_ALLOWED_TO_LIST_USERS` |
| kitiltott felhasználó belépése         | `403`   | `BANNED_USER`                           |

> Biztonsági okból rossz jelszónál és nem létező e-mailnél **ugyanaz** az üzenet. Így nem lehet
> kipróbálgatni, hogy egy e-mail cím regisztrálva van-e. Ugyanezért a **már létező e-mail címre
> történő regisztráció is `200`-at ad**, mintha sikerült volna (új felhasználó persze nem jön
> létre). E-mail-megerősítés nélkül ilyenkor `422 USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL` lenne a
> válasz.

## 7. Saját végpontok védelme

A `lib/requireAuth.ts` két függvényt ad. A Route Handler `try` blokkjának **első soraként** hívd
meg:

```ts
export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    await requireRole(request, "admin"); // 401, ha nincs session; 403, ha nem admin
    // ... innentől biztosan admin hívja
  } catch (error) {
    return handleError(error);
  }
}
```

| Függvény                                | Mikor dob hibát?                          | Státusz       |
| --------------------------------------- | ----------------------------------------- | ------------- |
| `requireUser(request)`                  | nincs token, a token rossz vagy lejárt    | `401`         |
| `requireRole(request, "admin")`         | mint fent, **vagy** nincs meg a szerepkör | `401` / `403` |
| `requireRole(request, "user", "admin")` | ha a felsoroltak **egyike sincs** meg     | `401` / `403` |

Hogyan működik?

1. A `requireUser` meghívja az `auth.api.getSession({ headers: request.headers })`-t. Ez a sütiből
   vagy a `Bearer` fejlécből kiolvassa a tokent, és megkeresi a `session` sort.
2. Ha nincs érvényes session, `HttpError(401, ...)` kivételt dob.
3. A `catch` ágban a `handleError` felismeri a `HttpError`-t, és a benne lévő státusszal válaszol:
   `{ "message": "Bejelentkezés szükséges!" }`.

Mindkét függvény **visszaadja a sessiont**, így megtudhatod, ki küldte a kérést:

```ts
const { user } = await requireUser(request);
console.log(user.id, user.email, user.role);
```

**A mintavégpontokban:**

| Végpont                                  | Védelem                         |
| ---------------------------------------- | ------------------------------- |
| `GET /api-examples/articles`, `.../[id]` | nyilvános                       |
| `POST /api-examples/articles`            | `requireUser`                   |
| `PATCH /api-examples/articles/[id]`      | `requireUser`                   |
| `DELETE /api-examples/articles/[id]`     | `requireRole(request, "admin")` |
| `GET /api-examples/me`                   | `requireUser`                   |

A `GET /api-examples/me` példavégpont a bejelentkezett felhasználó adatait és belépési módjait adja
vissza. Bearer tokennel és sütivel is működik (az e-mail-megerősítés után a böngésző ide
kerül):

```json
{
  "id": "seed-user",
  "name": "Felhasználó",
  "email": "user@pelda.hu",
  "emailVerified": true,
  "image": null,
  "role": "user",
  "providers": ["credential"],
  "sessionExpiresAt": "2026-12-27T15:49:48.329Z"
}
```

A `providers` tömböt az `account` táblából kérdezi le, a Prisma ORM-mel:

```ts
const { user, session } = await requireUser(request);
const accounts = await db.orm.public.Account.where({ userId: user.id })
  .select("providerId", "createdAt")
  .all();
```

> Fontos: a védelemnek a **szerveren** kell lennie. Ha egy mobilalkalmazás csak elrejti a „Törlés"
> gombot, a végpontot attól még bárki meghívhatja Postmanből.

## 8. Böngésző vagy mobilalkalmazás: süti és Bearer token

A bejelentkezés válasza kétféleképpen is visszaadja a sessiont:

| Kliens                          | Honnan kapja?                                        | Hogyan küldi vissza?                      |
| ------------------------------- | ---------------------------------------------------- | ----------------------------------------- |
| **böngésző** (webes frontend)   | `set-cookie` fejléc (HttpOnly süti)                  | automatikusan, minden kérésben            |
| **mobilalkalmazás**, Postman, … | `set-auth-token` fejléc, vagy a törzs `token` mezője | `Authorization: Bearer <token>` fejlécben |

- A `HttpOnly` sütit a böngészőben futó JavaScript nem tudja kiolvasni, ezért egy XSS támadás sem
  tudja ellopni.
- A mobilalkalmazás biztonságos tárolóban tartsa a tokent (pl. Expo: `expo-secure-store`). Expo
  klienshez a `@better-auth/expo` csomag ad kész megoldást.
- A `set-auth-token` fejlécben aláírt (`token.aláírás` alakú), a törzsben aláíratlan token van; a
  szerver mindkettőt elfogadja.

> **Sütis kérésnél a Better Auth CSRF-védelmet is alkalmaz:** ha a kérés sütit küld, de nincs benne
> `Origin` fejléc, `403 MISSING_OR_NULL_ORIGIN` a válasz. Ezért van a `.vscode/settings.json`-ban
> `"rest-client.rememberCookiesForSubsequentRequests": false`: a `tests.http` csak a Bearer tokennel
> dolgozik.

## 9. Szerepkörök és admin végpontok

A szerepkör a `user` tábla `role` mezője. Regisztrációkor mindenki `user` lesz (`defaultRole`), a
szerepkört **csak admin** módosíthatja. Több szerepkör vesszővel elválasztva is lehet:
`"user,admin"`.

Az `admin` plugin végpontjai (mind admin tokent kér):

| Végpont                                     | Törzs / paraméter                            |
| ------------------------------------------- | -------------------------------------------- |
| `GET /api/auth/admin/list-users`            | `?limit=10&offset=0&searchValue=pelda`       |
| `POST /api/auth/admin/set-role`             | `{ userId, role }`                           |
| `POST /api/auth/admin/ban-user`             | `{ userId, banReason?, banExpiresIn? }` (mp) |
| `POST /api/auth/admin/unban-user`           | `{ userId }`                                 |
| `POST /api/auth/admin/revoke-user-sessions` | `{ userId }`: minden eszközről kilépteti     |
| `POST /api/auth/admin/remove-user`          | `{ userId }`: törli a felhasználót           |

Példa: egy felhasználó adminná tétele.

```http
POST {{baseUrl}}/api/auth/admin/set-role
Authorization: Bearer {{loginAdmin.response.headers.set-auth-token}}
Content-Type: application/json

{ "userId": "seed-user", "role": "admin" }
```

> A kitiltás (`ban-user`) a felhasználó összes sessionjét is törli, és a következő belépési
> kísérletre `403 BANNED_USER` a válasz.

**Minta felhasználók** (`prisma/seed.ts`, csak fejlesztéshez és a tesztekhez):

| E-mail           | Jelszó       | Szerepkör |
| ---------------- | ------------ | --------- |
| `admin@pelda.hu` | `Admin1234!` | `admin`   |
| `user@pelda.hu`  | `User1234!`  | `user`    |

## 10. A session élettartama

| Beállítás   | Alapérték | Jelentés                                                     |
| ----------- | --------- | ------------------------------------------------------------ |
| `expiresIn` | 7 nap     | ennyi idő után jár le a session                              |
| `updateAge` | 1 nap     | ha ennyi eltelt az utolsó frissítés óta, a lejárat kitolódik |

Aktív használat mellett tehát a session csak **7 nap inaktivitás** után jár le. Módosítás a
`lib/auth.ts`-ben (másodpercben):

```ts
export const auth = betterAuth({
  // ...
  session: {
    expiresIn: 60 * 60 * 24, // 1 nap
    updateAge: 60 * 60, // óránként hosszabbít
  },
});
```

**Mi történik a lejárt sessionnel?** A sor **nem törlődik magától**. Csak akkor törlődik, ha valaki
a lejárt tokennel küld kérést, vagy kijelentkezik. Az eldobott tokenek sorait a
`npm run db:cleanup` parancs takarítja ki (`prisma/cleanup-sessions.ts`); ez időzítve, pl. naponta
is futtatható.

> Miért nem JWT? Egy önálló, aláírt token (JWT) a lejáratáig érvényes, nem lehet visszavonni. A
> Better Auth sessionje adatbázisban van: kijelentkezéskor vagy kitiltáskor **azonnal**
> érvénytelen lesz.

## 11. Az e-mail cím megerősítése

Regisztrációkor bárki bármilyen e-mail címet beírhat: elgépelheti, vagy egy másik ember címét
adhatja meg. A megerősítés azt bizonyítja, hogy a cím **valóban a felhasználóé**: a szerver egy
linket küld rá, és csak a link megnyitása után engedi be.

```text
  kliens                                 szerver                          postafiók
    │ POST /api/auth/sign-up/email         │                                  │
    │ { email, password, name,             │ user (emailVerified: false)      │
    │   callbackURL } ───────────────────► │ megerősítő levél ──────────────► │
    │ ◄──────── 200, { token: null, ... }  │                                  │
    │                                      │                                  │
    │ POST /api/auth/sign-in/email ──────► │ nincs megerősítve                │
    │ ◄──────── 403 EMAIL_NOT_VERIFIED     │ a levelet újra kiküldi ────────► │
    │                                      │                                  │
    │ GET /api/auth/verify-email?token=... │ ◄──────── a link megnyitása ──── │
    │                                      │ emailVerified: true              │
    │ ◄─ 302 → callbackURL + session süti  │ új session                       │
```

**A beállítás** (`lib/auth.ts`):

| Beállítás                                       | Jelentés                                                            |
| ----------------------------------------------- | ------------------------------------------------------------------- |
| `emailAndPassword.requireEmailVerification`     | megerősítés nélkül nincs belépés (`403 EMAIL_NOT_VERIFIED`)         |
| `emailVerification.sendOnSignUp`                | regisztrációkor kiküldi a levelet                                   |
| `emailVerification.sendOnSignIn`                | megerősítetlen címmel próbált belépéskor újra kiküldi               |
| `emailVerification.autoSignInAfterVerification` | a link megnyitása be is jelentkeztet                                |
| `emailVerification.sendVerificationEmail`       | **a te függvényed**: ez küldi el a levelet (`user`, `url`, `token`) |
| `emailVerification.expiresIn`                   | a link érvényessége másodpercben (alapérték: `3600`, azaz 1 óra)    |

A Better Auth csak összeállítja a linket, a levelet a `sendVerificationEmail` függvény küldi el. A
projektben ez a `lib/email.ts` `sendEmail()` függvényét hívja.

**A végpontok:**

| Végpont                                  | Törzs / paraméter            | Válasz                            |
| ---------------------------------------- | ---------------------------- | --------------------------------- |
| `POST /api/auth/sign-up/email`           | `{ ..., callbackURL? }`      | `200`, `{ token: null, user }`    |
| `GET /api/auth/verify-email`             | `?token=...&callbackURL=...` | `302` a callbackURL-re, vagy JSON |
| `POST /api/auth/send-verification-email` | `{ email, callbackURL? }`    | mindig `{ "status": true }`       |

**A `callbackURL`:** ide irányít a link megnyitása után. A regisztráció törzsében kell megadni,
különben `/` lesz. Ennek a backendnek nincs kezdőoldala, ezért a `tests.http` a
`/api-examples/me` címet adja meg: a böngészőben megnyitott link után rögtön látszik a
bejelentkezett felhasználó. Ha a link hibás vagy lejárt, a böngésző a callbackURL-re kerül
`?error=INVALID_TOKEN` vagy `?error=TOKEN_EXPIRED` paraméterrel. callbackURL nélkül a válasz
`401` és JSON.

> Mobilalkalmazásnál a callbackURL egy deep link lehet (pl. `myapp://verified`), ehhez a sémát fel
> kell venni a `betterAuth({ trustedOrigins: ["myapp://"] })` listába.

**A levél elküldése** (`lib/email.ts`, a `nodemailer` csomaggal):

- Ha a `.env`-ben **nincs** `SMTP_HOST`, a levél nem megy ki, hanem a `npm run dev` terminál
  kimenetébe íródik. Fejlesztéshez ez elég, a linket onnan lehet kimásolni:

  ```text
  [email] SMTP_HOST nincs megadva, a levél csak a konzolra kerül:
    Címzett: uj.felhasznalo@pelda.hu
    Tárgy:   E-mail cím megerősítése

  Kedves Új Felhasználó!

  A regisztráció befejezéséhez nyisd meg ezt a linket:
  http://localhost:3000/api/auth/verify-email?token=eyJhbGciOi...&callbackURL=%2Fapi-examples%2Fme
  ```

- **Mailpit** (helyi tesztpostafiók, Dockerrel: `docker run -p 8025:8025 -p 1025:1025 axllent/mailpit`):
  `SMTP_HOST="localhost"`, `SMTP_PORT="1025"`. A levelek a <http://localhost:8025> oldalon
  olvashatók, és valódi címre semmi nem megy ki.
- **Gmail**: `SMTP_HOST="smtp.gmail.com"`, `SMTP_PORT="465"`, `SMTP_USER` a Gmail cím, `SMTP_PASS`
  egy **alkalmazásjelszó** (nem a fiók jelszava! Google-fiók → Biztonság → Kétlépcsős azonosítás →
  Alkalmazásjelszavak).

> Ha a levélküldés hibát dob (pl. rossz SMTP jelszó), a Better Auth a hibát a konzolra írja, de a
> regisztráció ettől még sikeres. A felhasználó a `send-verification-email` végponttal kérhet új
> levelet.

A seed két felhasználójánál (`admin@pelda.hu`, `user@pelda.hu`) az `emailVerified` már `true`, ezért
ők megerősítés nélkül is beléphetnek.

## 12. A Better Auth hívása szerveroldali kódból

Az `auth.api` objektumon minden végpont függvényként is elérhető. Így nem kell HTTP kérést
küldeni, például tesztekben vagy szkriptekben:

```ts
import { auth } from "@/lib/auth";

const { token, user } = await auth.api.signInEmail({
  body: { email: "user@pelda.hu", password: "User1234!" },
});

const session = await auth.api.getSession({ headers: request.headers }); // vagy null
```

A Vitest tesztek is így jelentkeznek be (`tests/helpers.ts`):

```ts
const token = await signIn("user@pelda.hu", "User1234!");
const res = await DELETE(
  makeRequest("DELETE", "/api-examples/articles/1", undefined, token), // 4. paraméter: Bearer token
  idParams(1),
);
expect(res.status).toBe(403); // user szerepkörrel nem törölhet
```

Kész példák:

| Tesztfájl                          | Mit mutat be?                                                |
| ---------------------------------- | ------------------------------------------------------------ |
| `tests/auth.test.ts`               | bejelentkezés, `401` token nélkül, `403` szerepkör hiányában |
| `tests/email-verification.test.ts` | regisztráció → levél → link megnyitása → belépés             |

Az e-mail-megerősítés tesztje nem küld levelet: a `vi.mock` a `sendEmail` függvényt egy
kémfüggvényre cseréli, és a tesztből kiolvasható, mit küldött volna a Better Auth:

```ts
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));

// ... a regisztráció után:
const sent = vi.mocked(sendEmail).mock.calls[0]![0];
const link = new URL(sent.text.match(/https?:\/\/\S+/)![0]);
const res = await authGET(makeRequest("GET", link.pathname + link.search));
expect(res.status).toBe(302); // megerősítve, átirányít a callbackURL-re
```

A Vitestről bővebben: [VITEST.md](VITEST.md).

## 13. Gyakori hibák

| Hibaüzenet / jelenség                             | Ok és megoldás                                                               |
| ------------------------------------------------- | ---------------------------------------------------------------------------- |
| `401 Bejelentkezés szükséges!`, pedig beléptél    | lemaradt az `Authorization: Bearer ...` fejléc, vagy elírtad a `Bearer` szót |
| a token korábban működött, most `401`             | kijelentkeztél, lejárt, vagy a seed újrafutott: jelentkezz be újra           |
| `403 MISSING_OR_NULL_ORIGIN`                      | sütit küldtél `Origin` fejléc nélkül (8. pont): használd a Bearer tokent     |
| `403 Nincs jogosultságod...`                      | a felhasználónak nincs meg a szerepköre: `set-role` admin tokennel           |
| `400 FIELD_NOT_ALLOWED`                           | regisztrációkor `role` mezőt küldtél: a szerepkört csak admin állíthatja     |
| `403 EMAIL_NOT_VERIFIED`                          | a felhasználó még nem nyitotta meg a megerősítő linket (11. pont)            |
| nem jön meg a megerősítő levél                    | nincs `SMTP_HOST`: a levél a `npm run dev` terminálban van; vagy spam mappa  |
| a megerősítő link `TOKEN_EXPIRED` hibát ad        | 1 óránál régebbi: kérj újat (`send-verification-email`)                      |
| a link után `404` oldal jön                       | a regisztrációban nem adtál meg `callbackURL`-t, így a `/`-ra irányít        |
| `relation "user" does not exist`                  | nincsenek létrehozva a táblák: `npm run db:update` (vagy `db:init`)          |
| `BETTER_AUTH_SECRET is missing`                   | nincs `.env`, vagy hiányzik belőle a változó                                 |
| `should be at least 32 characters` figyelmeztetés | túl rövid a titok: generálj újat (2. pont)                                   |
| élesben nem jó a session / átirányítás            | a `BETTER_AUTH_URL` még `localhost`-ra mutat: állítsd a valódi domainre      |
| a `requireUser` nem állítja meg a kérést          | nem a `try` blokkban hívtad, vagy lemaradt előle az `await`                  |

## 14. Gyakorló feladatok

1. A `tests.http`-ben regisztrálj egy új felhasználót, és erősítsd meg az e-mail címét a terminálban
   megjelenő linkkel. Jelentkezz be vele, és próbálj meg törölni egy cikket. Milyen státuszt kapsz?
   Az admin tokennel tedd adminná (`set-role`), jelentkezz be újra, és próbáld meg ismét.
2. Regisztrálj, de **ne** erősítsd meg a címet. Próbálj belépni: mit kapsz, és hány levél jelenik
   meg a terminálban? Nézd meg Prisma Studióban (`npm run db:studio`) a `user` tábla
   `emailVerified` mezőjét a megerősítés előtt és után.
3. Állítsd a megerősítő link érvényességét 2 percre (`emailVerification.expiresIn`), és próbáld ki
   a lejárt linket böngészőben. Hova irányít, és milyen `error` paraméterrel?
4. Állíts be Mailpitet (11. pont), és nézd meg a levél HTML változatát a <http://localhost:8025>
   oldalon. Írd át a levél szövegét a `lib/auth.ts`-ben.
5. Módosítsd úgy a `PATCH /api-examples/articles/[id]` végpontot, hogy csak `admin` hívhassa.
   Futtasd a teszteket: melyik bukik el, és miért? Javítsd a tesztet is.
6. Írj Vitest tesztet arra, hogy kijelentkezés után ugyanaz a token már `401`-et ad a
   `/api-examples/me` végponton (tipp: a `POST /api/auth/sign-out` a `@/app/api/auth/[...all]/route`
   `POST` függvényével hívható, a `makeRequest` 4. paraméterében a tokennel).
7. Állítsd a session élettartamát 1 percre (`expiresIn: 60`, `updateAge: 0`). Jelentkezz be, várj
   egy percet, és kérd le a `get-session`-t. Nézd meg Prisma Studióban, mi történt a `session`
   sorral. Utána állítsd vissza a beállítást!
8. Tilts ki egy általad regisztrált felhasználót (`ban-user`), próbálj belépni vele, majd oldd fel
   (`unban-user`).
