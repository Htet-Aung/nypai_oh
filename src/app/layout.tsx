import type { Metadata, Viewport } from "next";
import { Cinzel, Fredoka, JetBrains_Mono, Manrope, Nunito } from "next/font/google";
import "./globals.css";

const cinzel = Cinzel({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-passport-display",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-passport-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "700", "800"],
  variable: "--font-passport-mono",
  display: "swap",
});

const fredoka = Fredoka({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-dq-display",
  display: "swap",
});

const nunito = Nunito({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-dq-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Discovery Quest — NYP SIT Open House 2027",
  description:
    "Interactive Cluedo & campus scavenger hunt for Nanyang Polytechnic School of Information Technology Open House 2027.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#0b1430",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${cinzel.variable} ${manrope.variable} ${jetbrainsMono.variable} ${fredoka.variable} ${nunito.variable}`}
    >
      <body className="antialiased">{children}</body>
    </html>
  );
}
