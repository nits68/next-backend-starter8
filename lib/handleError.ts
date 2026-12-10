import { NextResponse } from "next/server";

// Shared error handler for Route Handlers
export function handleError(error: unknown) {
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
