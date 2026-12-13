import "server-only";
import { connection, NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { AppError } from "./errors";

/** Standard error body: { error: { code, message, details? } } */
export function errorResponse(err: unknown): NextResponse {
  if (err instanceof AppError) {
    return NextResponse.json(
      { error: { code: err.code, message: err.message, details: err.details } },
      { status: err.status },
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid request",
          details: err.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
      },
      { status: 422 },
    );
  }
  // Never leak internals or PII to the client; log server-side only.
  console.error("Unhandled API error:", err instanceof Error ? err.message : err);
  return NextResponse.json(
    { error: { code: "INTERNAL", message: "Something went wrong" } },
    { status: 500 },
  );
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response | NextResponse>;

/** Wraps a route handler so thrown errors become the standard error response. */
export function route<C = unknown>(handler: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    // Every API route is per-request. Opting in here, *outside* the try/catch, lets Next see its
    // "prerender is complete" signal (it must not be caught and logged as an error) and mark the
    // route dynamic instead of trying to prerender it at build time.
    await connection();
    try {
      return await handler(req, ctx);
    } catch (err) {
      return errorResponse(err);
    }
  };
}

/** Parse and validate a JSON body; throws a ZodError / AppError on failure. */
export async function parseBody<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new AppError("BAD_REQUEST", "Request body must be valid JSON");
  }
  return schema.parse(json);
}

/** Validate URL search params against a schema. */
export function parseQuery<T>(req: Request, schema: ZodType<T>): T {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  return schema.parse(params);
}
