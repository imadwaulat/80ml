import type { Metadata } from "next";
import { Poppins, Open_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-heading",
});

const openSans = Open_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-body",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "80ml — Chat App Wireframe Generator",
  description: "Generate wireframe HTML chat simulator dari deskripsi bebas.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${poppins.variable} ${openSans.variable} ${jetbrainsMono.variable}`}>
      <body
        style={{
          margin: 0,
          fontFamily: "var(--font-body), -apple-system, Segoe UI, Roboto, sans-serif",
          color: "#1E293B",
        }}
      >
        {children}
      </body>
    </html>
  );
}
