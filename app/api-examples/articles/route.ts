import { NextRequest, NextResponse } from "next/server";

import { handleError } from "@/lib/handleError";
import { handleErrorZod } from "@/lib/handleErrorZod";
import { requireUser } from "@/lib/requireAuth";
import { articleCreateSchema } from "@/lib/validations/article";
import { db } from "@/prisma/db";

// Összes rekord lekérdezése
export async function GET() {
  try {
    const data = await db.orm.public.Article.include("author")
      .orderBy((e) => e.id.asc())
      .all();
    return NextResponse.json(data);
  } catch (error) {
    return handleError(error);
  }
}

// Új rekord létrehozása (csak bejelentkezett felhasználó: 401, ha nincs session)
export async function POST(request: NextRequest) {
  try {
    await requireUser(request);

    // Zod-al:
    const data = articleCreateSchema.parse(await request.json());

    // zod-nélkül:
    // const data = await request.json() as any;
    // delete data.id;
    // delete data.createdAt; // if exist field
    // delete data.updatedAt; // if exist field

    const newOne = await db.orm.public.Article.create(data);
    return NextResponse.json(newOne, { status: 201 });
  } catch (error) {
    return handleErrorZod(error);
    // return handleError(error);
  }
}
