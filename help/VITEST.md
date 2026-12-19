# Vitest: automatikus tesztek a backendhez

Tanulói segédlet a [Vitest](https://vitest.dev) tesztkeretrendszerhez. A példák a projektben használt
`vitest@5` verzióval készültek, és mindegyiket lefuttattuk.

## 1. Mire jó?

Eddig a végpontokat kézzel próbáltad ki (`tests.http`, Postman). Az **automatikus teszt** egy kis
program, amely meghívja a kódodat, és ellenőrzi, hogy a várt eredményt adja-e. Egyszer megírod,
utána egyetlen paranccsal bármikor újrafuttatod, például minden módosítás után.

Így rögtön kiderül, ha egy javítás elrontott egy másik, korábban működő részt (**regresszió**).

| Teszt típusa           | Mit vizsgál?                                       | Példa a projektben       |
| ---------------------- | -------------------------------------------------- | ------------------------ |
| **egységteszt** (unit) | egy függvény önmagában, adatbázis nélkül           | Zod séma, `handleError`  |
| **integrációs teszt**  | több rész együtt: route handler + valódi adatbázis | `tests/articles.test.ts` |

## 2. Telepítés (új projektben)

A sablonban a Vitest **már telepítve és beállítva** van. Új projektben így adhatod hozzá:

```bash
npm install -D vitest
```

A `-D` (`--save-dev`) miatt fejlesztői függőség lesz: az éles futtatáshoz nem kell.

Ezután a `package.json` `scripts` részébe:

```json
"test": "vitest run",
"test:watch": "vitest"
```

| Parancs              | Mit csinál?                                                     |
| -------------------- | --------------------------------------------------------------- |
| `npm test`           | lefuttatja az összes tesztet egyszer, aztán kilép               |
| `npm run test:watch` | figyelő mód: fájl mentésekor újrafuttatja az érintett teszteket |

> Figyelő módban `q`-val lehet kilépni, `a`-val az összes tesztet újrafuttatni.

## 3. Beállítás: `vitest.config.ts`

A legegyszerűbb beállítás egy Next.js backend projekthez:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true, // a "@/..." importok működjenek (tsconfig.json "paths")
  },
  test: {
    environment: "node", // nincs böngésző, a tesztek Node.js-ben futnak
    include: ["tests/**/*.test.ts"], // hol keresse a tesztfájlokat
  },
});
```

A sablon `vitest.config.ts`-e ezen felül az adatbázis miatt még ezeket állítja be:

| Beállítás                    | Mire kell?                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------- |
| `env: { DATABASE_URL }`      | a `TEST_DATABASE_URL`-t használja, ha meg van adva, különben a `DATABASE_URL`-t |
| `fileParallelism: false`     | a tesztfájlok **egymás után** futnak, mert ugyanazt az adatbázist írják         |
| `globalSetup`                | `tests/globalSetup.ts`: a `prisma/seed.ts` lefut az összes teszt előtt és után  |
| `setupFiles`                 | `tests/setup.ts`: minden tesztfájl végén lezárja az adatbázis kapcsolatot       |
| `testTimeout`, `hookTimeout` | távoli adatbázisnál (pl. Neon) az első kapcsolódás lassabb lehet                |

> **FIGYELEM:** a tesztek a seeddel `TRUNCATE`-elik a táblákat. Éles adatbázison **soha** ne
> futtasd! Érdemes külön teszt adatbázist létrehozni, és a `.env`-ben megadni:
> `TEST_DATABASE_URL="postgresql://..."`.

## 4. Az első teszt

A tesztfájl neve `.test.ts`-re végződik, és a `tests/` mappába kerül (ezt írtuk az `include`-ba).

Készítsünk egy kis segédfüggvényt, amely az URL-ből kapott azonosítót ellenőrzi (a route-okban most
többször is ugyanez a kód szerepel):

```ts
// lib/parseId.ts
export function parseId(value: string): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id >= 1 ? id : null;
}
```

A teszt hozzá:

```ts
// tests/parseId.test.ts
import { describe, expect, it } from "vitest";

import { parseId } from "@/lib/parseId";

describe("parseId", () => {
  it("pozitív egész számot ad vissza", () => {
    expect(parseId("42")).toBe(42);
  });

  it("hibás bemenet esetén null", () => {
    expect(parseId("abc")).toBeNull();
    expect(parseId("0")).toBeNull();
    expect(parseId("1.5")).toBeNull();
  });
});
```

A három építőelem:

| Elem                    | Jelentés                                                       |
| ----------------------- | -------------------------------------------------------------- |
| `describe("név", fn)`   | tesztek csoportja (általában egy függvény vagy egy végpont)    |
| `it("mit vár", fn)`     | egy teszteset; a neve mondatként írja le az elvárt viselkedést |
| `expect(érték).toBe(x)` | **állítás**: ha nem teljesül, a teszt elbukik (piros)          |

> Az `it` helyett `test` is írható, a kettő ugyanaz.

Egy teszt felépítése általában három lépés (**AAA**):

1. **Arrange** (előkészítés): bemenő adatok, rekordok létrehozása;
2. **Act** (végrehajtás): a tesztelt függvény meghívása;
3. **Assert** (ellenőrzés): `expect(...)`.

## 5. A leggyakoribb ellenőrzések (matcherek)

| Matcher                          | Mikor teljesül?                                                   |
| -------------------------------- | ----------------------------------------------------------------- |
| `.toBe(5)`                       | pontosan egyenlő (`===`); számhoz, szöveghez, `true`/`false`-hoz  |
| `.toEqual({ a: 1 })`             | tartalmilag egyenlő objektum/tömb (minden mező egyezik)           |
| `.toMatchObject({ a: 1 })`       | **részleges** egyezés: a megadott mezők egyeznek, a többi mindegy |
| `.toBeNull()`                    | `null`                                                            |
| `.toBeUndefined()`               | `undefined`                                                       |
| `.toBeTruthy()` / `.toBeFalsy()` | igaznak / hamisnak számít                                         |
| `.toHaveLength(3)`               | a tömb (szöveg) hossza 3                                          |
| `.toContain("film")`             | a szöveg tartalmazza / a tömbben van ilyen elem                   |
| `.toHaveProperty("rating")`      | az objektumnak van ilyen kulcsa                                   |
| `.toBeGreaterThan(0)`            | nagyobb mint (van `LessThan`, `OrEqual` változat is)              |
| `.toBeInstanceOf(Date)`          | adott osztály példánya                                            |
| `.toThrow()`                     | a függvény kivételt dob (lásd 7. pont)                            |

Tagadás: `.not` a matcher elé, pl. `expect(data).not.toHaveLength(0)`.

**`toBe` vagy `toEqual`?** Objektumot ne `toBe`-vel hasonlíts: két külön objektum sosem
„ugyanaz", még ha a tartalmuk egyezik is.

```ts
expect({ a: 1 }).toEqual({ a: 1 }); // ✓
expect({ a: 1 }).toBe({ a: 1 }); // ✗ elbukik
```

**Ismeretlen érték:** ha csak a típus számít (pl. az adatbázis adja az `id`-t), használd az
`expect.any()`-t:

```ts
expect(created).toMatchObject({ id: expect.any(Number), title: "Teszt cikk" });
```

## 6. Egy teszt, több bemenet: `it.each`

Ha ugyanazt kell több értékkel kipróbálni, ne másold le a tesztet:

```ts
it.each(["abc", "0", "-3", "1.5", ""])("hibás bemenet (%s) esetén null", (value) => {
  expect(parseId(value)).toBeNull();
});
```

Mindegyik érték **külön tesztként** fut és jelenik meg; a `%s` helyére a bemenet kerül.

## 7. Kivételek és aszinkron kód

**Kivétel dobása:** a függvényt be kell csomagolni egy nyílfüggvénybe, különben a kivétel még az
`expect` előtt „kirobban":

```ts
expect(() => articleCreateSchema.parse({ authorId: 1, title: "x", likes: 5 })).toThrow(z.ZodError);
```

**Aszinkron függvény:** a tesztfüggvény legyen `async`, és várd meg (`await`) az eredményt:

```ts
it("...", async () => {
  const res = await GET();
  expect(res.status).toBe(200);
});
```

Promise eredményének közvetlen ellenőrzése:

```ts
await expect(Promise.resolve(5)).resolves.toBe(5);
await expect(Promise.reject(new Error("hiba"))).rejects.toThrow("hiba");
```

> Gyakori hiba: lemarad az `await`. Ilyenkor a teszt „zöld" lesz, mielőtt az ellenőrzés egyáltalán
> lefutna.

## 8. Egységteszt adatbázis nélkül: a Zod séma

A validációs sémák önmagukban is tesztelhetők, ehhez nem kell se szerver, se adatbázis. A
`safeParse()` nem dob kivételt, hanem `{ success, data | error }` objektumot ad vissza, ezt
kényelmes ellenőrizni:

```ts
// tests/article-schema.test.ts
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { articleCreateSchema, articleUpdateSchema } from "@/lib/validations/article";

describe("articleCreateSchema", () => {
  it("elfogadja a helyes adatot", () => {
    const result = articleCreateSchema.safeParse({ authorId: 1, title: "Első cikk" });
    expect(result.success).toBe(true);
  });

  it("a publishedAt szöveget Date-té alakítja", () => {
    const data = articleCreateSchema.parse({
      authorId: 1,
      title: "Dátumos",
      publishedAt: "2026-12-01T10:00:00Z",
    });
    expect(data.publishedAt).toBeInstanceOf(Date);
  });

  it("üres cím és 1–5-ön kívüli értékelés: hiba a két mezőre", () => {
    const result = articleCreateSchema.safeParse({ authorId: 1, title: "", rating: 9 });
    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = z.flattenError(result.error);
      expect(Object.keys(errors.fieldErrors)).toEqual(["title", "rating"]);
    }
  });

  it("a módosító séma üres objektumot is elfogad", () => {
    expect(articleUpdateSchema.safeParse({}).success).toBe(true);
  });
});
```

Ugyanígy tesztelhető a közös hibakezelő is (a `NextResponse` egy szabványos `Response`):

```ts
import { handleError } from "@/lib/handleError";

it("hibás JSON (SyntaxError) esetén 400", async () => {
  const res = handleError(new SyntaxError("Unexpected token"));
  expect(res.status).toBe(400);
  expect(await res.json()).toEqual({ message: "Invalid JSON body" });
});
```

## 9. Végpontok tesztelése (route handler + adatbázis)

A sablon tesztjei a route handlereket (`GET`, `POST`, `PATCH`, `DELETE`) **közvetlenül hívják meg**,
mint egy sima függvényt: nem kell hozzá `npm run dev`. A kérést és a dinamikus `[id]` paramétert a
`tests/helpers.ts` függvényei állítják elő:

| Segédfüggvény                      | Mit ad?                                                  |
| ---------------------------------- | -------------------------------------------------------- |
| `makeRequest(method, path, body?)` | `NextRequest` objektum; ha van `body`, JSON-ként küldi   |
| `idParams(id)`                     | `{ params: Promise<{ id }> }`, ahogy a Next.js átadja    |
| `json(res)`                        | a válasz törzse JSON-ként (`any` típussal, kényelmesebb) |

```ts
import { describe, expect, it } from "vitest";

import { GET } from "@/app/api-examples/articles/[id]/route";

import { idParams, json, makeRequest } from "./helpers";

describe("GET /api-examples/articles/[id]", () => {
  it("visszaadja a cikket a szerzőjével", async () => {
    const res = await GET(makeRequest("GET", "/api-examples/articles/4"), idParams(4));
    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({ id: 4, author: { name: "Nagy Péter" } });
  });

  it("nem létező id esetén 404", async () => {
    const res = await GET(makeRequest("GET", "/api-examples/articles/999999"), idParams(999999));
    expect(res.status).toBe(404);
  });
});
```

POST kérés törzzsel:

```ts
const res = await POST(
  makeRequest("POST", "/api-examples/articles", { authorId: 2, title: "Teszt cikk" }),
);
expect(res.status).toBe(201);
```

**Mit érdemes egy végpontnál tesztelni?**

- a „boldog utat": helyes kérés → `200` / `201` / `204` és a várt adat;
- hibás bemenet → `400` (hiányzó mező, rossz típus, ismeretlen mező, hibás `id`);
- nem létező rekord → `404`;
- adatbázis szabály megsértése (idegen kulcs, `UNIQUE`, `CHECK`) → `400` és az `sqlState`.

**Szabály a módosító tesztekhez:** a tesztek a seed adataira (15 szerző, 20 cikk) építenek. Ha egy
teszt **töröl** vagy **módosít**, ne a seed egy rekordját rontsa el (azt egy másik teszt még
várhatja), hanem először hozzon létre egy sajátot:

```ts
const article = await db.orm.public.Article.create({ authorId: 15, title: "Törlendő" });
const res = await DELETE(
  makeRequest("DELETE", `/api-examples/articles/${article.id}`),
  idParams(article.id),
);
expect(res.status).toBe(204);
```

## 10. Előkészítő és takarító függvények (hookok)

| Hook             | Mikor fut?                                   |
| ---------------- | -------------------------------------------- |
| `beforeAll(fn)`  | egyszer, a csoport (fájl) első tesztje előtt |
| `beforeEach(fn)` | **minden** teszt előtt                       |
| `afterEach(fn)`  | **minden** teszt után                        |
| `afterAll(fn)`   | egyszer, az utolsó teszt után                |

`describe` blokkon belül csak az adott csoportra érvényesek. Példa:

```ts
import { beforeEach, describe, expect, it } from "vitest";

describe("DELETE", () => {
  let id: number;

  beforeEach(async () => {
    const article = await db.orm.public.Article.create({ authorId: 15, title: "Törlendő" });
    id = article.id;
  });

  it("törli a cikket", async () => {
    // ...
  });
});
```

> A sablonban a `tests/setup.ts` egy `afterAll`-lal zárja le az adatbázis kapcsolatot minden
> tesztfájl végén. Ezt nem kell a saját tesztjeidbe beírnod.

## 11. Kémfüggvény: `vi.fn()`

A `vi.fn()` egy „üres" függvény, amely megjegyzi, hányszor és milyen paraméterekkel hívták. Akkor
hasznos, ha azt akarod ellenőrizni, hogy a kódod meghív-e valamit.

```ts
import { expect, it, vi } from "vitest";

it("figyeli a hívásokat", () => {
  const log = vi.fn();
  [1, 2].forEach((e) => log(e * 10));

  expect(log).toHaveBeenCalledTimes(2);
  expect(log).toHaveBeenLastCalledWith(20);
});
```

## 12. Futtatás, szűrés

```bash
npm test                                   # minden teszt
npm run test:watch                         # figyelő mód
npx vitest run tests/articles.test.ts      # csak egy fájl
npx vitest run articles                    # fájlnév részlet alapján
npx vitest run -t "404"                    # csak azok a tesztek, amelyek nevében szerepel
```

Ideiglenesen a kódban is szűrhetsz (beadás előtt vedd ki!):

| Írásmód          | Hatás                                 |
| ---------------- | ------------------------------------- |
| `it.only(...)`   | a fájlban csak ez a teszt fut         |
| `it.skip(...)`   | ezt a tesztet kihagyja (sárgán jelzi) |
| `it.todo("...")` | emlékeztető: még megírandó teszt      |

**A kimenet olvasása:** a `✓` sikeres, a `×` sikertelen teszt. Hibánál a Vitest kiírja a fájlt és a
sort, valamint az **Expected** (várt) és **Received** (kapott) értéket. Először mindig ezt a kettőt
hasonlítsd össze.

## 13. Gyakori hibák

| Hibaüzenet / jelenség                         | Ok és megoldás                                                           |
| --------------------------------------------- | ------------------------------------------------------------------------ |
| `No test files found`                         | a fájl neve nem `.test.ts`-re végződik, vagy nem a `tests/` mappában van |
| `Cannot find package '@/...'`                 | hiányzik a `resolve.tsconfigPaths: true` a konfigurációból               |
| `Nincs megadva adatbázis...`                  | nincs `.env`, vagy üres benne a `DATABASE_URL`                           |
| a teszt zöld, pedig nem kéne                  | lemaradt az `await` egy aszinkron hívás elől                             |
| a teszt egyedül zöld, a többivel együtt piros | egy másik teszt megváltoztatta a seed adatait (lásd 9. pont szabálya)    |
| `Test timed out in 15000ms`                   | lassú/elérhetetlen adatbázis, vagy egy Promise sosem teljesül            |
| `toBe` elbukik két egyforma objektumra        | objektumhoz `toEqual` / `toMatchObject` kell                             |
| dátum nem egyezik                             | a JSON-ban a dátum **szöveg** (`"2026-12-01T10:00:00.000Z"`), nem `Date` |

## 14. Gyakorló feladatok

1. Készítsd el a `lib/parseId.ts`-t, írd meg a tesztjét, majd cseréld le vele a route-okban lévő
   ismétlődő `id`-ellenőrzést. Futtasd a teljes tesztcsomagot: minden zöld maradt?
2. Bővítsd a `parseId` tesztjét a `" 7 "` és az `"1e2"` bemenettel. Mit ad vissza a függvény? Ha
   ez nem kívánatos, javítsd a függvényt, és a teszt mutassa meg, hogy a javítás működik.
3. Írj egységtesztet az `articleCreateSchema`-hoz: a `title` legfeljebb 255 karakter lehet
   (tipp: `"a".repeat(256)`).
4. Írj tesztet arra, hogy a `PATCH` hibás JSON törzs esetén `400`-at és
   `{ message: "Invalid JSON body" }`-t ad (a `makeRequest` helyett itt kézzel kell `NextRequest`-et
   készíteni, `body: "{rossz json"` értékkel).
5. Ha új modellt / végpontot készítesz, írj hozzá tesztfájlt a 9. pont szempontjai alapján.
