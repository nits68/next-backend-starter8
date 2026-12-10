import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */

  // Backend-only (API) projekt: nincsenek oldalak, így a Cache Components /
  // partial prefetching / képoptimalizálás beállításokra nincs szükség.
  // A Route Handler-ek (app/**/route.ts) alapértelmezetten nem cache-eltek.

  // A Prisma ORM csomagjai a Node.js runtime-ban futnak, ne csomagolja be őket a bundler
  serverExternalPackages: ["@prisma/orm-postgres"],
};

export default nextConfig;
