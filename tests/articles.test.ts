import { beforeAll, describe, expect, it } from "vitest";

import { GET, POST } from "@/app/api-examples/articles/route";

import { json, makeRequest, signIn } from "./helpers";

// /api-examples/articles  (GET: összes cikk, POST: új cikk)
// A tesztek előtt a prisma/seed.ts 15 szerzőt és 20 cikket tölt be (id-k 1-től).

describe("GET /api-examples/articles", () => {
  it("visszaadja az összes cikket id szerint rendezve, a szerzővel együtt", async () => {
    const res = await GET();
    expect(res.status).toBe(200);

    const data = await json(res);
    expect(data).toHaveLength(20);
    // id szerint növekvő sorrend: az első az 1-es, az utolsó a 20-as
    expect(data[0].id).toBe(1);
    expect(data[19].id).toBe(20);
    // toMatchObject: csak a megadott mezőket ellenőrzi, a többit (pl. createdAt) figyelmen kívül hagyja
    expect(data[0]).toMatchObject({
      id: 1,
      title: "Kedvenc magyar filmem",
      author: { id: 1, name: "Kiss Anna" },
    });
  });
});

describe("POST /api-examples/articles", () => {
  // a POST bejelentkezést igényel: egy "user" szerepkörű felhasználó tokenje
  let token: string;
  beforeAll(async () => {
    token = await signIn("user@pelda.hu", "User1234!");
  });

  it("létrehoz egy cikket: 201 és a mentett rekord", async () => {
    const body = {
      authorId: 2,
      title: "Teszt cikk",
      rating: 3,
      publishedAt: "2026-12-01T10:00:00Z",
    };
    const res = await POST(makeRequest("POST", "/api-examples/articles", body, token));
    expect(res.status).toBe(201);

    const created = await json(res);
    // expect.any(): a típust ellenőrzi, az adatbázis által adott értéket (id) nem
    expect(created).toMatchObject({
      id: expect.any(Number),
      authorId: 2,
      title: "Teszt cikk",
      rating: 3,
    });
    // a JSON-ban a dátum szövegként érkezik
    expect(created.publishedAt).toBe("2026-12-01T10:00:00.000Z");
  });

  it("ismeretlen mező és hibás érték esetén 400 a Zod hibalistával", async () => {
    const body = { authorId: 1, title: "", rating: 9, unknownField: true };
    const res = await POST(makeRequest("POST", "/api-examples/articles", body, token));
    expect(res.status).toBe(400);

    const data = await json(res);
    // z.strictObject: az ismeretlen kulcs általános (formErrors) hiba
    expect(data.errors.formErrors[0]).toContain("unknownField");
    // mezőnkénti hibák (fieldErrors): a hibás mezők kulcsként szerepelnek
    expect(data.errors.fieldErrors).toHaveProperty("title");
    expect(data.errors.fieldErrors).toHaveProperty("rating");
  });

  it("nem létező szerző esetén 400 az adatbázis idegen kulcs hibájával (23503)", async () => {
    const res = await POST(
      makeRequest("POST", "/api-examples/articles", { authorId: 999, title: "Árva" }, token),
    );
    expect(res.status).toBe(400);
    expect(await json(res)).toMatchObject({ sqlState: "23503" });
  });
});
