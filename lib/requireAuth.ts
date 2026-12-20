// Hitelesítés és jogosultság ellenőrzése Route Handlerekben.
// Használat a try blokk elején:
//   const session = await requireUser(request);           // bármely bejelentkezett felhasználó
//   const session = await requireRole(request, "admin");  // csak a megadott szerepkör(ök)
// Hiba esetén HttpError-t dobnak, amit a handleError / handleErrorZod 401-es vagy 403-as
// válasszá alakít. A session a cookie-ból vagy az "Authorization: Bearer <token>" fejlécből jön.

import { auth } from "@/lib/auth";

export type Role = "user" | "admin";

// Hiba HTTP státuszkóddal (pl. 401, 403), a handleError / handleErrorZod ezzel a kóddal válaszol
export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// 401, ha nincs érvényes session
export async function requireUser(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    throw new HttpError(401, "Bejelentkezés szükséges!");
  }
  return session;
}

// 403, ha a felhasználónak egyik megadott szerepköre sincs meg.
// Az admin plugin a role mezőben vesszővel elválasztva több szerepkört is tárolhat ("user,admin").
export async function requireRole(request: Request, ...roles: Role[]) {
  const session = await requireUser(request);
  const userRoles = (session.user.role ?? "").split(",");
  if (!roles.some((e) => userRoles.includes(e))) {
    throw new HttpError(403, "Nincs jogosultságod ehhez a művelethez!");
  }
  return session;
}
