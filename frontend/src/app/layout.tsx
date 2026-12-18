import type { Metadata } from "next";
import { headers } from "next/headers";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { AuthProvider } from "@/components/AuthProvider";

// Self-hosted at build time by next/font: no render-blocking request to Google Fonts.
const displayFont = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
  variable: "--font-display",
});
const sansFont = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-sans",
});

const siteUrl = (process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://snvora.vercel.app").replace(
  /\/$/,
  ""
);
const siteDescription =
  "Discover vetted Indian wedding & event professionals — caterers, decorators, photographers, makeup artists, mehndi artists, DJs, planners, and heritage venues on SNVIBE.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "SNVIBE | Every Celebration, One Destination.",
    template: "%s | SNVIBE",
  },
  description: siteDescription,
  openGraph: {
    type: "website",
    siteName: "SNVIBE",
    locale: "en_IN",
    title: "SNVIBE | Every Celebration, One Destination.",
    description: siteDescription,
    images: [{ url: "/images/hero-celebration.jpg", width: 1376, height: 768 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "SNVIBE | Every Celebration, One Destination.",
    description: siteDescription,
    images: ["/images/hero-celebration.jpg"],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Reading request headers makes RootLayout render per request so Next.js
  // injects the middleware CSP nonce onto inline hydration/bootstrap scripts.
  await headers();
  return (
    <html lang="en" className={`${displayFont.variable} ${sansFont.variable}`}>
      <body className="flex min-h-screen flex-col font-sans">
        <AuthProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}
