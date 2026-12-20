import { execFileSync } from "node:child_process";

import type { TestProject } from "vitest/node";

// A prisma/seed.ts futtatása külön Node folyamatban (ugyanúgy, mint az `npm run db:seed`),
// a vitest.config.ts-ben kiválasztott adatbázison. A már beállított DATABASE_URL elsőbbséget
// élvez a --env-file-ban (.env) lévővel szemben.
function seed(databaseUrl: string) {
  execFileSync(process.execPath, ["--env-file-if-exists=.env", "prisma/seed.ts"], {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: "inherit",
  });
}

export default function setup(project: TestProject) {
  const databaseUrl = project.config.env["DATABASE_URL"];
  if (!databaseUrl) {
    throw new Error(
      "Nincs megadva adatbázis: állítsd be a DATABASE_URL-t vagy a TEST_DATABASE_URL-t!",
    );
  }

  // ismert kiinduló állapot: 15 szerző, 20 cikk (id-k 1-től), 2 felhasználó (admin, user)
  seed(databaseUrl);

  // a visszaadott függvény az összes teszt után fut: az adatok visszaállítása
  return () => seed(databaseUrl);
}
