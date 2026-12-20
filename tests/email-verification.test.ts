import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET as authGET, POST as authPOST } from "@/app/api/auth/[...all]/route";
import { GET as meGET } from "@/app/api-examples/me/route";
import { sendEmail } from "@/lib/email";

import { json, makeRequest } from "./helpers";

// A levélküldést kicseréljük egy kémfüggvényre: nem megy ki levél, de a tesztből kiolvasható,
// mit küldött volna a Better Auth (címzett, megerősítő link).
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));

// Egyedi cím, hogy a teszt ismételten is futtatható legyen (a seed a végén úgyis törli)
const email = `megerosites.${Date.now()}@pelda.hu`;
const password = "Jelszo1234!";

// az első levélben kapott megerősítő link (a 3. teszt nyitja meg)
let verifyLink: URL;

// minden teszt előtt nullázzuk a kémfüggvény számlálóját
beforeEach(() => {
  vi.mocked(sendEmail).mockClear();
});

describe("E-mail cím megerősítése", () => {
  it("regisztráció: nincs token, a megerősítő levél kimegy", async () => {
    const res = await authPOST(
      makeRequest("POST", "/api/auth/sign-up/email", {
        email,
        password,
        name: "Megerősítés Teszt",
        callbackURL: "/api-examples/me",
      }),
    );
    expect(res.status).toBe(200);
    const data = await json(res);
    expect(data.token).toBeNull();
    expect(data.user).toMatchObject({ email, emailVerified: false });

    expect(sendEmail).toHaveBeenCalledTimes(1);
    const sent = vi.mocked(sendEmail).mock.calls[0]![0];
    expect(sent.to).toBe(email);

    // a levél szövegéből kiolvassuk a linket
    verifyLink = new URL(sent.text.match(/https?:\/\/\S+/)![0]);
    expect(verifyLink.pathname).toBe("/api/auth/verify-email");
  });

  it("megerősítés előtt a bejelentkezés 403 EMAIL_NOT_VERIFIED, és újra kimegy a levél", async () => {
    const res = await authPOST(makeRequest("POST", "/api/auth/sign-in/email", { email, password }));
    expect(res.status).toBe(403);
    expect(await json(res)).toMatchObject({ code: "EMAIL_NOT_VERIFIED" });
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("a levélben lévő link megerősíti a címet, bejelentkeztet és a callbackURL-re irányít", async () => {
    const res = await authGET(makeRequest("GET", verifyLink.pathname + verifyLink.search));
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/api-examples/me");

    // autoSignInAfterVerification: a válasz sessiont is ad (böngészőben süti, itt a Bearer token)
    const token = res.headers.get("set-auth-token") ?? "";
    expect(token).not.toBe("");
    const me = await meGET(makeRequest("GET", "/api-examples/me", undefined, token));
    expect(await json(me)).toMatchObject({
      email,
      emailVerified: true,
      providers: ["credential"],
    });
  });

  it("megerősítés után a bejelentkezés sikeres", async () => {
    const res = await authPOST(makeRequest("POST", "/api/auth/sign-in/email", { email, password }));
    expect(res.status).toBe(200);
    expect((await json(res)).token).toEqual(expect.any(String));
  });

  it("hibás token: 401 INVALID_TOKEN", async () => {
    const res = await authGET(makeRequest("GET", "/api/auth/verify-email?token=rossz"));
    expect(res.status).toBe(401);
    expect(await json(res)).toMatchObject({ code: "INVALID_TOKEN" });
  });
});
