import type { Metadata, Viewport } from "next";
import "@/styles/jcv.css";

// JCV Awards: nada de esto aparece en Google (noindex) y no se comparte con vista previa.
export const metadata: Metadata = {
  title: "JCV Awards · Jóvenes CV",
  description: "Votación de los JCV Awards de Jóvenes Cristo Viviente.",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export const viewport: Viewport = { themeColor: "#021f23" };

export default function JcvLayout({ children }: { children: React.ReactNode }) {
  return children;
}
