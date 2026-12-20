import { NextRequest } from "next/server";

import { auth } from "@/lib/auth";

// A route handlereket közvetlenül hívjuk (nem indul Next.js szerver),
// ezért a kérést (NextRequest) és a dinamikus paramétert (params) nekünk kell előállítani.

const BASE_URL = "http://localhost:3000";

// Kérés összeállítása: opcionális JSON törzzsel és Bearer tokennel (bejelentkezett felhasználó)
export function makeRequest(method: string, path: string, body?: unknown, token?: string) {
  const headers = new Headers();
  if (body !== undefined) headers.set("Content-Type", "application/json");
  if (token !== undefined) headers.set("Authorization", `Bearer ${token}`);
  return new NextRequest(new URL(path, BASE_URL), {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

// Bejelentkezés a seedben létrehozott felhasználóval (prisma/seed.ts), a session tokent adja vissza.
// A Better Auth API-ját közvetlenül hívjuk, HTTP kérés nélkül.
export async function signIn(email: string, password: string) {
  const result = await auth.api.signInEmail({ body: { email, password } });
  return result.token;
}

// A dinamikus [id] szegmens: a Next.js 15+ Promise-ként adja át
export function idParams(id: string | number) {
  return { params: Promise.resolve({ id: String(id) }) };
}

// A válasz törzse JSON-ként. A Node típusai szerint a Response.json() eredménye `unknown`;
// a tesztekben az `any` kényelmesebb (a mezőket úgyis az expect ellenőrzi).
export async function json(res: Response): Promise<any> {
  return res.json();
}
