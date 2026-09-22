import type { Metadata, Viewport } from "next";
import "@fontsource-variable/heebo";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "T4 | ניהול טופס 4", template: "%s | T4 ניהול טופס 4" },
  description: "ניהול תהליכי טופס 4: יועצים, צ'קליסטים, בקשות חתימה ומעקב התקדמות",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0f766e",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="he" dir="rtl" className="h-full">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
