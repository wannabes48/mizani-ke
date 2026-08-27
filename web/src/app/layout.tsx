import type { Metadata } from "next";
import { Source_Serif_4, Inter, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-source-serif",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-inter",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Mizani — Every kilo has a paper trail",
  description:
    "Mizani turns Kenya's informal waste collection into verifiable transaction history — financeable for aggregators, reportable for manufacturers, traceable for everyone downstream.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body
        className={`${sourceSerif.variable} ${inter.variable} ${plexMono.variable} font-sans bg-kraft text-ledger-ink antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
