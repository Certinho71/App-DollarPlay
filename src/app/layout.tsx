import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { publicOrigin } from "@/lib/http";
import "./globals.css";

const archivo = localFont({
  src: "../../node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2",
  variable: "--font-archivo",
  weight: "100 900",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

const description =
  "Assista a vídeos e visite sites de anunciantes internacionais. O saldo rende em dólar e o saque vai para a sua chave Pix, em reais.";

export async function generateMetadata(): Promise<Metadata> {
  return {
    // A imagem de compartilhamento precisa do endereço completo, seja qual for o domínio do app.
    metadataBase: new URL(publicOrigin(await headers())),
    title: { default: "Trocado: ganhe em dólar, saque no Pix", template: "%s | Trocado" },
    description,
    applicationName: "Trocado",
    appleWebApp: { capable: true, title: "Trocado", statusBarStyle: "default" },
    openGraph: { title: "Trocado: ganhe em dólar, saque no Pix", description, locale: "pt_BR", type: "website" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f4bfc8",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={archivo.variable}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
