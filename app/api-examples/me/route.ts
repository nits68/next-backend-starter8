import { NextRequest, NextResponse } from "next/server";

import { handleError } from "@/lib/handleError";
import { requireUser } from "@/lib/requireAuth";
import { db } from "@/prisma/db";

// A bejelentkezett felhasználó adatai és belépési módjai (401, ha nincs session).
// A session jöhet Bearer tokenből (mobil, tests.http) vagy sütiből (böngésző: ide irányít vissza
// az e-mail-megerősítő link).
export async function GET(request: NextRequest) {
  try {
    const { user, session } = await requireUser(request);

    // Az account tábla: felhasználónként annyi sor, ahány belépési mód
    // ("credential" = e-mail + jelszó)
    const accounts = await db.orm.public.Account.where({ userId: user.id })
      .select("providerId", "createdAt")
      .orderBy((a) => a.createdAt.asc())
      .all();

    return NextResponse.json({
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      image: user.image,
      role: user.role,
      providers: accounts.map((a) => a.providerId),
      sessionExpiresAt: session.expiresAt,
    });
  } catch (error) {
    return handleError(error);
  }
}
