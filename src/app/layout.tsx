import "@fontsource-variable/figtree";
import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: { default: "HOMEVAULT", template: "%s · HOMEVAULT" },
  description: "Every Collection. Every Record. Accounted For.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#245C40" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-NG">
      <body>{children}</body>
    </html>
  );
}
