import type { Viewport } from "next";
import "./globals.css";

export const metadata = {
  title: "LunaJoy · Find your clinician",
  description:
    "Explore your options for therapy and medication management with fictional profiles.",
};

export const viewport: Viewport = { viewportFit: "cover" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link
          rel="preload"
          as="font"
          type="font/woff2"
          href="/type.woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
