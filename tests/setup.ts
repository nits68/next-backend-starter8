import { afterAll } from "vitest";

import { db } from "@/prisma/db";

// Minden tesztfájl saját modul-példányt (és így saját connection poolt) kap:
// a fájl végén lezárjuk, hogy a teszt folyamat ne várjon a nyitott kapcsolatokra.
// (Route handlerben a db.close() hívása tilos, itt a tesztkörnyezet zárja.)
afterAll(async () => {
  await db.close();
});
