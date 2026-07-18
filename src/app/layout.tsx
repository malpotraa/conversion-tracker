import type { Metadata } from "next";
import { Bricolage_Grotesque, Instrument_Sans, JetBrains_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";
import { auth } from "@/auth";
import { ActorProvider } from "@/components/actor-context";
import { AppShell } from "@/components/app-shell";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
});

const instrument = Instrument_Sans({
  variable: "--font-instrument",
  subsets: ["latin"],
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Conversion Tracking Manager",
  description: "One canonical name for every conversion, mapped across every platform.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();
  const sessionUser = session?.user
    ? { email: session.user.email ?? "", name: session.user.name ?? null }
    : null;
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${instrument.variable} ${jetbrains.variable} h-full`}
    >
      <body className="atmosphere min-h-full flex flex-col">
        <ActorProvider>
          <AppShell sessionUser={sessionUser}>{children}</AppShell>
        </ActorProvider>
        <Toaster
          theme="dark"
          position="bottom-right"
          toastOptions={{
            style: {
              background: "var(--raised)",
              border: "1px solid var(--edge-strong)",
              color: "var(--ink)",
            },
          }}
        />
      </body>
    </html>
  );
}
