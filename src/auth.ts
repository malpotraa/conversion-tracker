import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

// The Google Workspace domain allowed to sign in, e.g. "example.com".
// REQUIRED when auth is enabled — with no domain configured, all sign-ins
// are rejected (fail closed) rather than letting anyone in.
export const ALLOWED_EMAIL_DOMAIN = process.env.ALLOWED_EMAIL_DOMAIN || "";

/**
 * Auth is enforced in production always (fail-closed — missing credentials
 * mean nobody gets in, never everybody), and locally only when Google
 * credentials are configured. Plain local dev keeps the x-actor stub.
 */
export const authEnabled = process.env.NODE_ENV === "production" || !!process.env.GOOGLE_CLIENT_ID;

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true, // Cloud Run sits behind Google's proxy; host comes from headers
  secret: process.env.AUTH_SECRET ?? "local-dev-only-secret",
  session: { strategy: "jwt" },
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
  ],
  callbacks: {
    // Belt and braces on top of an Internal OAuth consent screen: only
    // verified Workspace emails on the configured domain may sign in.
    signIn({ profile }) {
      if (!ALLOWED_EMAIL_DOMAIN) return false;
      const email = profile?.email ?? "";
      return profile?.email_verified === true && email.endsWith("@" + ALLOWED_EMAIL_DOMAIN);
    },
  },
});
