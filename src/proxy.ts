import { NextResponse } from "next/server";
import { auth, authEnabled } from "@/auth";

/**
 * Next 16 proxy (the middleware successor): every page and API route requires
 * a session when auth is enabled. Unauthenticated API calls get a 401;
 * unauthenticated page loads are redirected to Google sign-in.
 */
export default auth((req) => {
  if (!authEnabled || req.auth) return NextResponse.next();

  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const signInUrl = new URL("/api/auth/signin", req.nextUrl.origin);
  // Relative callback — behind Cloud Run's proxy, req.nextUrl.href leaks the
  // container-internal host (0.0.0.0:8080); NextAuth resolves relative paths
  // against its own public base URL instead.
  signInUrl.searchParams.set("callbackUrl", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(signInUrl);
});

export const config = {
  // Everything except the auth endpoints themselves and static assets.
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon\\.ico).*)"],
};
