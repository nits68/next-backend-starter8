import { beforeAll, describe, expect, it } from "vitest";

import { DELETE, GET, PATCH } from "@/app/api-examples/articles/[id]/route";
import { db } from "@/prisma/db";

import { idParams, json, makeRequest, signIn } from "./helpers";

// /api-examples/articles/[id]  (GET: egy cikk, PATCH: módosítás, DELETE: törlés)

describe("GET /api-examples/articles/[id]", () => {
  it("visszaadja a cikket a szerzőjével", async () => {
    const res = await GET(makeRequest("GET", "/api-examples/articles/4"), idParams(4));
    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({
      id: 4,
      title: "Macskafogó újranézve",
      author: { name: "Nagy Péter" },
    });
  });

  it("nem létező id esetén 404", async () => {
    const res = await GET(makeRequest("GET", "/api-examples/articles/999999"), idParams(999999));
    expect(res.status).toBe(404);
    expect(await json(res)).toEqual({ message: "Nincs ilyen cikk!" });
  });

  // it.each: ugyanaz a teszt több bemenettel (mindegyik külön tesztként jelenik meg)
  it.each(["abc", "0", "-3", "1.5"])("hibás id (%s) esetén 400", async (id) => {
    const res = await GET(makeRequest("GET", `/api-examples/articles/${id}`), idParams(id));
    expect(res.status).toBe(400);
  });
});

describe("PATCH /api-examples/articles/[id]", () => {
  // a PATCH bejelentkezést igényel (bármely szerepkör)
  let token: string;
  beforeAll(async () => {
    token = await signIn("user@pelda.hu", "User1234!");
  });

  it("csak a megadott mezőket módosítja", async () => {
    const res = await PATCH(
      makeRequest("PATCH", "/api-examples/articles/3", { published: true, rating: 4 }, token),
      idParams(3),
    );
    expect(res.status).toBe(200);
    // a nem küldött mező (title) változatlan marad
    expect(await json(res)).toMatchObject({
      id: 3,
      title: "Klasszikusok hétvégére",
      published: true,
      rating: 4,
    });
  });

  it("a CHECK szabályt sértő értéket már a Zod elutasítja: 400", async () => {
    const res = await PATCH(
      makeRequest("PATCH", "/api-examples/articles/3", { rating: 6 }, token),
      idParams(3),
    );
    expect(res.status).toBe(400);
    const data = await json(res);
    expect(data.errors.fieldErrors).toHaveProperty("rating");
  });

  it("nem létező id esetén 404", async () => {
    const res = await PATCH(
      makeRequest("PATCH", "/api-examples/articles/999999", { title: "Nincs" }, token),
      idParams(999999),
    );
    expect(res.status).toBe(404);
  });
});

describe("DELETE /api-examples/articles/[id]", () => {
  // a DELETE admin szerepkört igényel
  let token: string;
  beforeAll(async () => {
    token = await signIn("admin@pelda.hu", "Admin1234!");
  });

  it("törli a cikket: 204, utána a lekérdezés 404", async () => {
    // előkészítés közvetlenül az ORM-mel: saját rekordot törlünk, így a seed adatai
    // (és a többi tesztfájl elvárásai) nem változnak
    const article = await db.orm.public.Article.create({ authorId: 15, title: "Törlendő" });
    const url = `/api-examples/articles/${article.id}`;

    const res = await DELETE(makeRequest("DELETE", url, undefined, token), idParams(article.id));
    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");

    const after = await GET(makeRequest("GET", url), idParams(article.id));
    expect(after.status).toBe(404);
  });

  it("nem létező id esetén 404", async () => {
    const res = await DELETE(
      makeRequest("DELETE", "/api-examples/articles/999999", undefined, token),
      idParams(999999),
    );
    expect(res.status).toBe(404);
  });

  it("hibás id esetén 400", async () => {
    const res = await DELETE(
      makeRequest("DELETE", "/api-examples/articles/abc", undefined, token),
      idParams("abc"),
    );
    expect(res.status).toBe(400);
  });
});
