import { NextResponse } from "next/server";
import { z } from "zod";

// Shared error handler for Route Handlers
export function handleErrorZod(error: unknown) {
  if (error instanceof SyntaxError) {
    return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 });
  }
  
  // Handle Zod validation errors:
  if (error instanceof z.ZodError) {
    return NextResponse.json({ errors: z.flattenError(error) }, { status: 400 });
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
