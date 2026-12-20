import { describe, expect, it } from "vitest";

import { GET as authGET, POST as authPOST } from "@/app/api/auth/[...all]/route";
import { DELETE } from "@/app/api-examples/articles/[id]/route";
import { POST } from "@/app/api-examples/articles/route";

import { idParams, json, makeRequest, signIn } from "./helpers";

// Hitelesítés (Better Auth) és jogosultság (szerepkörök) a seed felhasználóival:
// admin@pelda.hu (admin) és user@pelda.hu (user), lásd prisma/seed.ts.

describe("Hitelesítés és szerepkörök", () => {
  it("bejelentkezés után a set-auth-token fejlécben kapott Bearer tokennel él a session", async () => {
    // ugyanaz a kérés, amit egy mobilalkalmazás küld: POST /api/auth/sign-in/email
    const loginRes = await authPOST(
      makeRequest("POST", "/api/auth/sign-in/email", {
        email: "admin@pelda.hu",
        password: "Admin1234!",
      }),
    );
    expect(loginRes.status).toBe(200);
    const token = loginRes.headers.get("set-auth-token") ?? "";
    expect(token).not.toBe("");

    // a token a további kérések Authorization fejlécében megy vissza
    const sessionRes = await authGET(makeRequest("GET", "/api/auth/get-session", undefined, token));
    const data = await json(sessionRes);
    expect(data.user).toMatchObject({ email: "admin@pelda.hu", role: "admin" });
  });

  it("token nélkül a védett végpont 401-et ad", async () => {
    const res = await POST(
      makeRequest("POST", "/api-examples/articles", { authorId: 1, title: "X" }),
    );
    expect(res.status).toBe(401);
    expect(await json(res)).toEqual({ message: "Bejelentkezés szükséges!" });
  });

  it("user szerepkörrel a törlés 403, mert ahhoz admin kell", async () => {
    const token = await signIn("user@pelda.hu", "User1234!");
    const res = await DELETE(
      makeRequest("DELETE", "/api-examples/articles/1", undefined, token),
      idParams(1),
    );
    expect(res.status).toBe(403);
    expect(await json(res)).toEqual({ message: "Nincs jogosultságod ehhez a művelethez!" });
  });
});
