import { NextRequest, NextResponse } from "next/server";

import { handleError } from "@/lib/handleError";
import { handleErrorZod } from "@/lib/handleErrorZod";
import { requireRole, requireUser } from "@/lib/requireAuth";
import { articleUpdateSchema } from "@/lib/validations/article";
import { db } from "@/prisma/db";

// Mindkét route itt dinamikusan kapja az id paramétert
type Params = { params: Promise<{ id: string }> };

// Egy rekord lekérdezése azonosító alapján
export async function GET(_request: NextRequest, { params }: Params) {
  try {
    // dinamikus paraméter kiolvasása és ellenőrzése
    const p = await params;
    // csak pozitív egész szám fogadható el ("abc", "1.5", "-3", "0" → 400)
    const id = Number(p.id);
    if (!Number.isInteger(id) || id < 1) {
      return NextResponse.json({ message: "Hibás azonosító!" }, { status: 400 });
    }
    const data = await db.orm.public.Article.include("author").where({ id }).first();
    if (!data) {
      return NextResponse.json({ message: "Nincs ilyen cikk!" }, { status: 404 });
    }
    return NextResponse.json(data);
  } catch (error) {
    return handleError(error);
  }
}

// Rekord részleges módosítása (csak a kérésben megadott mezők változnak)
// Csak bejelentkezett felhasználó (401, ha nincs session)
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    await requireUser(request);

    // dinamikus paraméter kiolvasása és ellenőrzése
    const p = await params;
    // csak pozitív egész szám fogadható el ("abc", "1.5", "-3", "0" → 400)
    const id = Number(p.id);
    if (!Number.isInteger(id) || id < 1) {
      return NextResponse.json({ message: "Hibás azonosító!" }, { status: 400 });
    }

    // Zod-al: a séma csak az engedélyezett mezőket engedi át
    const data = articleUpdateSchema.parse(await request.json());

    // Zod-nélkül:
    // const data = await request.json() as any;
    // delete data.id;
    // delete data.createdAt; // if exist field
    // delete data.updatedAt; // if exist field

    const updated = await db.orm.public.Article.where({ id }).updateFirst(data);
    if (!updated) {
      return NextResponse.json({ message: "Nincs ilyen cikk!" }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (error) {
    return handleErrorZod(error);
  }
}

// Rekord törlése: csak admin szerepkörrel (401, ha nincs session; 403, ha nem admin)
export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    await requireRole(request, "admin");

    // dinamikus paraméter kiolvasása és ellenőrzése
    const p = await params;
    // csak pozitív egész szám fogadható el ("abc", "1.5", "-3", "0" → 400)
    const id = Number(p.id);
    if (!Number.isInteger(id) || id < 1) {
      return NextResponse.json({ message: "Hibás azonosító!" }, { status: 400 });
    }
    const deleted = await db.orm.public.Article.where({ id }).deleteFirst();
    if (!deleted) {
      return NextResponse.json({ message: "Nincs ilyen cikk!" }, { status: 404 });
    }
    // sikeres törlés, nincs visszaadandó tartalom (204 No Content)
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return handleError(error);
  }
}
