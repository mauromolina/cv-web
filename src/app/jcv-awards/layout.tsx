import { COLOR_NAVEGADOR } from "@/lib/jcv/tema";
import type { Metadata, Viewport } from "next";
import { Antonio, Inter } from "next/font/google";
import "@/styles/jcv.css";

// Fuentes solo de los JCV Awards (estética v2): "Awards" en Inter fina y el "2027" en Antonio.
// Inter e Inter Display (el resto) vienen de la web y no se cargan de nuevo.
const interFina = Inter({ subsets: ["latin"], weight: "300", variable: "--font-inter-fina", display: "swap" });
const antonio = Antonio({ subsets: ["latin"], weight: "600", variable: "--font-antonio", display: "swap" });

// JCV Awards: nada de esto aparece en Google (noindex) y no se comparte con vista previa.
export const metadata: Metadata = {
  title: "JCV Awards · Jóvenes CV",
  description: "Votación de los JCV Awards de Jóvenes Cristo Viviente.",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export const viewport: Viewport = { themeColor: COLOR_NAVEGADOR };

export default function JcvLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${interFina.variable} ${antonio.variable}`} style={{ display: "contents" }}>
      {children}
    </div>
  );
}
