import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

// A .env beolvasása (a Next.js és a Prisma CLI is ezt használja).
// A tesztek a TEST_DATABASE_URL adatbázison futnak, ha meg van adva, különben a DATABASE_URL-en.
// FIGYELEM: a tesztek írják az adatbázist, és előttük/utánuk a prisma/seed.ts újratölti
// (TRUNCATE + minta adatok), ezért éles adatbázist SOHA ne adj meg!
const env = loadEnv("test", process.cwd(), "");
const databaseUrl =
  process.env["TEST_DATABASE_URL"] ?? env["TEST_DATABASE_URL"] ?? env["DATABASE_URL"];

export default defineConfig({
  resolve: {
    // a tsconfig.json "@/*" aliasának használata (pl. "@/prisma/db")
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    env: {
      DATABASE_URL: databaseUrl ?? "",
      // Better Auth (lib/auth.ts): ha a .env nem adja meg, egy csak tesztekhez használt érték
      BETTER_AUTH_SECRET: env["BETTER_AUTH_SECRET"] ?? "csak-teszthez-hasznalt-titok-0123456789",
      BETTER_AUTH_URL: env["BETTER_AUTH_URL"] ?? "http://localhost:3000",
    },
    // a tesztfájlok ugyanazt az adatbázist módosítják, ezért egymás után futnak
    fileParallelism: false,
    // seed a tesztek előtt (ismert kiinduló állapot) és után (adatok visszaállítása)
    globalSetup: ["tests/globalSetup.ts"],
    // a tesztfájlonkénti adatbázis kapcsolat lezárása
    setupFiles: ["tests/setup.ts"],
    // távoli adatbázis (pl. Neon) esetén az első kapcsolódás lassabb lehet
    testTimeout: 15_000,
    hookTimeout: 60_000,
  },
});
