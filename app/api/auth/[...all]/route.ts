import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/lib/auth";

// A Better Auth összes végpontja (/api/auth/...): regisztráció, be- és kijelentkezés,
// session lekérdezése, admin műveletek. A végpontok listája: lib/auth.ts.
export const { GET, POST } = toNextJsHandler(auth);
