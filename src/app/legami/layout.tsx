import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Legami & ibridazioni 3D — Simulatore di orbitali",
  description:
    "Simulatore 3D interattivo dei legami chimici: scegli due atomi, esplora tutte le ibridazioni (sp, sp², sp³, sp³d, sp³d², dsp², d²sp³) e guarda le nuvole elettroniche formare legami σ e π.",
  keywords: [
    "legami chimici",
    "ibridazione",
    "sp3",
    "sp2",
    "sp",
    "orbitali",
    "simulatore 3D",
    "chimica",
  ],
};

export default function LegamiLayout({ children }: { children: React.ReactNode }) {
  return children;
}
