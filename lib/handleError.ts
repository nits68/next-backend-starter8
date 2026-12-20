import { NextResponse } from "next/server";

import { HttpError } from "@/lib/requireAuth";

// Shared error handler for Route Handlers
export function handleError(error: unknown) {
  // Hitelesítési / jogosultsági hiba (requireUser, requireRole) → 401 / 403
  if (error instanceof HttpError) {
    return NextResponse.json({ message: error.message }, { status: error.status });
  }
  if (error instanceof SyntaxError) {
    return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 });
  }
  if (error instanceof Error) {
    return NextResponse.json(
      {
        message: error.message,
        sqlState: "sqlState" in error ? error.sqlState : undefined,
        constraint: "constraint" in error ? error.constraint : undefined,
      },
      { status: 400 },
    );
  }
  return NextResponse.json({ message: "Database error" }, { status: 500 });
}
