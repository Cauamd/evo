import type { Metadata, Viewport } from "next";
import { Inter, IBM_Plex_Mono } from "next/font/google";
import { BRAND_BOOT_SCRIPT } from "@evo/core";
import { Providers } from "@/components/layout/Providers";
import "./globals.css";

/*
 * Evo Sans: o brand book pede a fonte Evo Sans (400–700). Os arquivos não estão em
 * C:\Temp\videos\motion\indentidade\, então o fallback oficial (Inter) é usado.
 * Para trocar, coloque os .woff2 em /public/fonts e substitua por:
 *   import localFont from "next/font/local";
 *   const evo = localFont({ variable: "--font-evo", src: [
 *     { path: "../public/fonts/EvoSans-Regular.woff2", weight: "400" },
 *     { path: "../public/fonts/EvoSans-Medium.woff2", weight: "500" },
 *     { path: "../public/fonts/EvoSans-SemiBold.woff2", weight: "600" },
 *     { path: "../public/fonts/EvoSans-Bold.woff2", weight: "700" } ] });
 */
const evo = Inter({
  variable: "--font-evo",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Evo — Painel", template: "%s · Evo" },
  description: "Sistema de gestão da Evo para MEIs e pequenos empreendedores.",
};

export const viewport: Viewport = {
  themeColor: "#0A0B1E",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={`${evo.variable} ${plexMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Marca própria (Deluxe): aplica as cores salvas antes da primeira pintura. */}
        <script dangerouslySetInnerHTML={{ __html: BRAND_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
