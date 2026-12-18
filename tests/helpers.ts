import { NextRequest } from "next/server";

// A route handlereket közvetlenül hívjuk (nem indul Next.js szerver),
// ezért a kérést (NextRequest) és a dinamikus paramétert (params) nekünk kell előállítani.

const BASE_URL = "http://localhost:3000";

// Kérés összeállítása: opcionális JSON törzzsel
export function makeRequest(method: string, path: string, body?: unknown) {
  return new NextRequest(new URL(path, BASE_URL), {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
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
