import "server-only";
import { connection } from "next/server";

/** An error the user should see, with a stable code. Anything else is logged and hidden. */
export class ApiError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

/** Wraps a route handler: JSON out, ApiError as `{ error: { code, message } }`. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<unknown>) {
  return async (...args: A): Promise<Response> => {
    // API routes run per request; never prerender them at build time.
    await connection();
    try {
      return Response.json((await fn(...args)) ?? { ok: true });
    } catch (err) {
      if (err instanceof ApiError) {
        return Response.json({ error: { code: err.code, message: err.message } }, { status: err.status });
      }
      console.error(err);
      return Response.json(
        { error: { code: "SERVER_ERROR", message: "Something went wrong on our side. Try again." } },
        { status: 500 },
      );
    }
  };
}

/** Reads a JSON body, or an empty object. */
export async function body<T extends Record<string, unknown>>(request: Request): Promise<Partial<T>> {
  try {
    return (await request.json()) as Partial<T>;
  } catch {
    return {};
  }
}

/**
 * Refuses a request that another website could make with the visitor's cookie. A browser sends
 * Sec-Fetch-Site itself, and it cannot send JSON to another site without asking that site first.
 */
export function sameSiteJson(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  const json = (request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json");
  if ((site && site !== "same-origin") || !json) throw new ApiError("BAD_ORIGIN", "This request is not allowed.", 403);
}
