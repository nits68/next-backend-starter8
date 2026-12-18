import { describe, expect, it } from "vitest";

import { GET } from "@/app/api-examples/articles/search/route";

import { json, makeRequest } from "./helpers";

// /api-examples/articles/search?title=&author=
// a cím ÉS a szerző nevének részletére keres (ILIKE: kis- és nagybetű nem számít)

describe("GET /api-examples/articles/search", () => {
  it("a cím és a szerző neve alapján szűr", async () => {
    const res = await GET(
      makeRequest("GET", "/api-examples/articles/search?title=film&author=anna"),
    );
    expect(res.status).toBe(200);

    const data = await json(res);
    expect(data).toHaveLength(2);
    // minden találatra igaz feltétel
    for (const e of data) {
      expect(e.title.toLowerCase()).toContain("film");
      expect(e.author.name).toBe("Kiss Anna");
    }
  });

  it("kis- és nagybetűtől független, és üres tömböt ad, ha nincs találat", async () => {
    const upper = await GET(
      makeRequest("GET", "/api-examples/articles/search?title=FILM&author=ANNA"),
    );
    expect(await json(upper)).toHaveLength(2);

    const none = await GET(
      makeRequest("GET", "/api-examples/articles/search?title=film&author=nincs"),
    );
    expect(none.status).toBe(200);
    expect(await json(none)).toEqual([]);
  });

  it("hiányzó paraméter esetén 400", async () => {
    const res = await GET(makeRequest("GET", "/api-examples/articles/search?title=film"));
    expect(res.status).toBe(400);
    expect(await json(res)).toEqual({
      message: "A title és az author paraméter megadása kötelező!",
    });
  });
});
