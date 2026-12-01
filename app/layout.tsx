import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import "./globals.css";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { LanguageProvider } from "@/lib/i18n/language-provider";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "Bench — small tools for everyday files",
    template: "%s · Bench",
  },
  description:
    "A growing collection of fast, local-first tools for images, Word documents, PDFs, video, GIF/MP4 conversion, and art lookup. Eight tools run entirely in your browser; Pixiv Finder goes online only when you search.",
  applicationName: "Bench",
  keywords: [
    "image to PDF",
    "PDF converter",
    "video to GIF",
    "WebM to MP4",
    "MP4 converter",
    "Pixiv lookup",
    "reverse image search",
    "browser tools",
    "local-first",
    "file tools",
  ],
  authors: [{ name: "Bench" }],
  openGraph: {
    title: "Bench — small tools for everyday files",
    description:
      "Fast, focused tools for images, Word documents, PDFs, short video clips, GIF/MP4 conversion, and art lookup. Local by default, network only when you ask.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="flex min-h-screen flex-col font-sans">
        <LanguageProvider>
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </LanguageProvider>
      </body>
    </html>
  );
}
