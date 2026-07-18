import { NextRequest } from "next/server";
import { ZodError } from "zod";
import { auth, authEnabled } from "@/auth";

/**
 * Who is making this change, for the audit trail. With auth enabled the
 * session email is authoritative; the x-actor header stub only exists in
 * local dev without Google credentials.
 */
export async function getActor(req: NextRequest): Promise<string> {
  const session = await auth();
  if (session?.user?.email) return session.user.email;
  if (!authEnabled) return req.headers.get("x-actor")?.trim() || "Unknown";
  return "Unknown";
}

export function jsonError(status: number, message: string, extra?: Record<string, unknown>) {
  return Response.json({ error: message, ...extra }, { status });
}

export function handleRouteError(e: unknown) {
  if (e instanceof ZodError) {
    return jsonError(422, "Invalid request", { issues: e.issues });
  }
  console.error(e);
  return jsonError(500, "Internal server error");
}

export function parseDomains(json: string | null | undefined): string[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
