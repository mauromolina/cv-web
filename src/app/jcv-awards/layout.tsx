import { COLOR_NAVEGADOR } from "@/lib/jcv/tema";
import type { Metadata, Viewport } from "next";
import { Antonio, Inter } from "next/font/google";
import "@/styles/jcv.css";

// Fuentes solo de los JCV Awards (estética v2): "Awards" en Inter fina y el "2026" en Antonio.
// Inter e Inter Display (el resto) vienen de la web y no se cargan de nuevo.
const interFina = Inter({ subsets: ["latin"], weight: "300", variable: "--font-inter-fina", display: "swap" });
const antonio = Antonio({ subsets: ["latin"], weight: "600", variable: "--font-antonio", display: "swap" });

const SITE_URL = "https://cristoviviente.com";
const OG_ANCHA = { url: `${SITE_URL}/jcv-awards/og-jcv-awards-2026.jpg`, width: 1200, height: 630, alt: "JCV Awards 2026" };
const OG_CUADRADA = { url: `${SITE_URL}/jcv-awards/og-jcv-awards-2026-cuadrada.jpg`, width: 600, height: 600, alt: "JCV Awards 2026" };

// JCV Awards: nada de esto aparece en Google (noindex), pero el link tiene su propia vista previa
// (WhatsApp y redes): imagen ancha primero y cuadrada después. Panel y revelación heredan la misma.
// Ojo: WhatsApp guarda la vista previa la primera vez que alguien manda el link → publicar antes de mandarlo.
export const metadata: Metadata = {
  title: "JCV Awards · Jóvenes CV",
  description: "Votación de los JCV Awards de Jóvenes Cristo Viviente.",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  openGraph: {
    title: "JCV Awards 2026",
    description: "Votá a tus favoritos de Jóvenes Cristo Viviente.",
    url: `${SITE_URL}/jcv-awards`,
    siteName: "Jóvenes Cristo Viviente",
    locale: "es_AR",
    type: "website",
    images: [OG_ANCHA, OG_CUADRADA],
  },
  twitter: {
    card: "summary_large_image",
    title: "JCV Awards 2026",
    description: "Votá a tus favoritos de Jóvenes Cristo Viviente.",
    images: [OG_ANCHA.url],
  },
};

export const viewport: Viewport = { themeColor: COLOR_NAVEGADOR };

export default function JcvLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${interFina.variable} ${antonio.variable}`} style={{ display: "contents" }}>
      {children}
    </div>
  );
}
