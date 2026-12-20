/* eslint-disable no-console */
// Törli a lejárt Better Auth sessionöket (session.expiresAt < most) a .env-ben megadott
// (DATABASE_URL) adatbázisból. A Better Auth magától csak akkor töröl egy lejárt sessiont,
// ha valaki annak a tokenjével küld kérést; az eldobott tokenek sorai e nélkül megmaradnak.
// Használat: npm run db:cleanup  (időzítve is futtatható, pl. naponta cronból)

import { db } from "./db.ts";

async function main() {
  const now = new Date();

  const deleted = await db.orm.public.Session.where((s) => s.expiresAt.lt(now)).deleteAndCount();
  const remaining = await db.orm.public.Session.aggregate((a) => ({ count: a.count() }));

  console.log(`Törölt lejárt session: ${deleted}, megmaradt (érvényes): ${remaining.count}`);
  await db.close();
}

main().catch(async (error) => {
  console.error(error);
  await db.close();
  process.exit(1);
});
