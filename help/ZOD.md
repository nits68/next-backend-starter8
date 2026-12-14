# Zod 4: a legfontosabb tudnivalók

Tanulói segédlet a kérés törzsének (body) ellenőrzéséhez a Zod könyvtárral. A példák a projektben
használt `zod@4` verzióval készültek, a kimeneteket kipróbáltuk.

## 1. Mire jó?

A Zod-dal leírod, milyen adatot vársz (**séma**), aztán ellenőrzöd vele a beérkező adatot. Ha az
adat nem felel meg, a Zod hibát dob, és mezőnként megmondja, mi a baj. Így a hibás kérés el sem jut
az adatbázisig.

```ts
import { z } from "zod";

const articleCreateSchema = z.strictObject({
  title: z.string().min(1),
  rating: z.number().int().min(1).max(5),
});

const data = articleCreateSchema.parse(await request.json());
// data típusa: { title: string; rating: number }
```

A sémák helye a projektben: `lib/validations/<model>.ts`.

## 2. Alaptípusok

| Séma                  | Mit fogad el?                       |
| --------------------- | ----------------------------------- |
| `z.string()`          | szöveg                              |
| `z.number()`          | szám (egész vagy tört)              |
| `z.boolean()`         | `true` / `false`                    |
| `z.date()`            | `Date` objektum (JSON-ból nem jön!) |
| `z.enum(["a", "b"])`  | csak a felsorolt értékek egyike     |
| `z.array(z.string())` | szövegek tömbje                     |
| `z.email()`           | e-mail cím formátumú szöveg         |
| `z.url()`             | URL formátumú szöveg                |

## 3. Szabályok (láncolhatók)

**Szöveg:**

| Szabály           | Jelentés                                            |
| ----------------- | --------------------------------------------------- |
| `.min(1)`         | legalább 1 karakter (= nem üres)                    |
| `.max(100)`       | legfeljebb 100 karakter                             |
| `.length(5)`      | pontosan 5 karakter                                 |
| `.trim()`         | levágja a széleken lévő szóközöket ellenőrzés előtt |
| `.regex(/^\d+$/)` | illeszkedjen a reguláris kifejezésre                |

**Szám:**

| Szabály       | Jelentés   |
| ------------- | ---------- |
| `.int()`      | egész szám |
| `.positive()` | > 0        |
| `.min(1)`     | >= 1       |
| `.max(5)`     | <= 5       |

> Tipp: a `z.string().trim().min(1)` a csupa szóközből álló szöveget is elutasítja.

## 4. Kötelező vagy nem?

Alapból **minden mező kötelező**. Ezekkel lehet lazítani:

| Módosító        | Elfogad                       | Mikor használd?                                 |
| --------------- | ----------------------------- | ----------------------------------------------- |
| `.optional()`   | hiányzó mező (`undefined`)    | a mezőt nem kötelező elküldeni                  |
| `.nullable()`   | `null` érték                  | a mező értéke lehet `null`                      |
| `.nullish()`    | hiányzó mező **és** `null` is | nem kötelező oszlop az adatbázisban (`String?`) |
| `.default("x")` | hiányzó mező → `"x"` lesz     | alapértelmezett érték                           |

```ts
content: z.string().nullish(), // a contractban: content String?
```

## 5. Objektumok

| Séma                    | Ismeretlen mező a body-ban                 |
| ----------------------- | ------------------------------------------ |
| `z.object({...})`       | csendben kihagyja a kimenetből             |
| `z.strictObject({...})` | **hibát ad** (`Unrecognized key: "extra"`) |

A projektben a létrehozó (POST) sémák `z.strictObject`-tel készülnek.

**Séma átalakítása egy meglévőből:**

| Művelet                            | Eredmény                                    |
| ---------------------------------- | ------------------------------------------- |
| `schema.partial()`                 | minden mező opcionális lesz → **PATCH**-hez |
| `schema.pick({ title: true })`     | csak a felsorolt mezők maradnak             |
| `schema.omit({ email: true })`     | a felsorolt mezők kimaradnak                |
| `schema.extend({ x: z.string() })` | új mezőkkel bővít                           |

```ts
export const articleUpdateSchema = articleCreateSchema.partial();
```

## 6. Átalakítás: `z.coerce`

A `z.coerce` ellenőrzés előtt átalakítja az értéket. Főleg a dátumoknál kell, mert a JSON-ban a
dátum **szövegként** érkezik:

```ts
publishedAt: z.coerce.date(),   // "2026-01-02" → Date
price: z.coerce.number(),        // "12" → 12 (pl. query paraméterből)
```

## 7. Saját hibaüzenet

Minden szabálynak megadhatsz saját üzenetet:

```ts
title: z.string().min(1, "A cím kötelező!"),
rating: z.number().int().min(1, "Legalább 1!").max(5, "Legfeljebb 5!"),
```

## 8. `parse` vagy `safeParse`?

| Metódus               | Hibás adatnál                           | Mikor?                                   |
| --------------------- | --------------------------------------- | ---------------------------------------- |
| `schema.parse(x)`     | `ZodError` hibát **dob**                | `try`-on belül, a projektben ez a szokás |
| `schema.safeParse(x)` | `{ success: false, error }`-t ad vissza | ha nem akarsz `try`/`catch`-et           |

```ts
const result = articleCreateSchema.safeParse(body);
if (!result.success) {
  return NextResponse.json({ errors: z.flattenError(result.error) }, { status: 400 });
}
const data = result.data;
```

## 9. A hiba formája a válaszban

A `lib/handleErrorZod.ts` a `ZodError`-t `z.flattenError`-ral alakítja át, így ilyen választ kapsz
(400-as státusszal):

```json
{
  "errors": {
    "formErrors": ["Unrecognized key: \"extra\""],
    "fieldErrors": {
      "title": ["A cím kötelező!"],
      "rating": ["Too big: expected number to be <=5"],
      "email": ["Invalid email address"]
    }
  }
}
```

- `formErrors`: az egész objektumra vonatkozó hibák (pl. ismeretlen mező)
- `fieldErrors`: mezőnkénti hibák, **egyszerre az összes**

## 10. Több mezőt érintő feltétel: `.refine()`

Ha a szabály több mezőtől függ (pl. a befejezés a kezdés után legyen):

```ts
const bookingSchema = z
  .strictObject({
    start: z.coerce.date(),
    end: z.coerce.date(),
  })
  .refine((d) => d.end > d.start, {
    message: "A befejezés a kezdés után legyen!",
    path: ["end"], // melyik mezőnél jelenjen meg a hiba
  });
```

> Figyelem: a `.refine()` után a sémán már nem hívható `.partial()`, `.pick()`, `.omit()`, ezért
> ezeket előbb alkalmazd.

## 11. Típus a sémából: `z.infer`

Nem kell külön TypeScript típust írni, a sémából kiolvasható:

```ts
export type ArticleCreate = z.infer<typeof articleCreateSchema>;
```

## 12. Teljes példa

`lib/validations/article.ts`:

```ts
import { z } from "zod";

export const articleCreateSchema = z.strictObject({
  authorId: z.number().int().positive(),
  title: z.string().trim().min(1, "A cím kötelező!"),
  content: z.string().nullish(),
  published: z.boolean().nullish(),
  publishedAt: z.coerce.date().nullish(),
  rating: z.number().int().min(1).max(5).nullish(),
});

export const articleUpdateSchema = articleCreateSchema.partial();
```

`app/api-examples/articles/route.ts`:

```ts
export async function POST(request: NextRequest) {
  try {
    const data = articleCreateSchema.parse(await request.json());
    const newOne = await db.orm.public.Article.create(data);
    return NextResponse.json(newOne, { status: 201 });
  } catch (error) {
    return handleErrorZod(error); // ZodError → 400
  }
}
```

## 13. Zod vagy CHECK?

A Zod az **API-n beérkező** kérést ellenőrzi, és barátságos, mezőnkénti hibaüzenetet ad. Az
adatbázis `CHECK` megszorításai (lásd `CHECK.md`) **minden** írást ellenőriznek, akárhonnan jön.
A gyakorlatban a fontos szabályokat mindkét helyen megadják.
