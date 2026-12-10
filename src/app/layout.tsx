import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Legami & ibridazioni 3D — Simulatore di orbitali",
  description:
    "Simulatore 3D interattivo dei legami chimici: scegli due atomi, esplora tutte le ibridazioni e guarda le nuvole elettroniche formare legami σ e π.",
  keywords: ["legami chimici", "ibridazione", "orbitali", "simulatore 3D", "chimica"],
  authors: [{ name: "Legami 3D" }],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  );
}
