/* -------------------------------------------------------------------------- */
/*  Modello chimico per il simulatore di legami e ibridazioni                  */
/*  Geometrie in unità Å, angoli in gradi, dati didattici (valori tipici).      */
/* -------------------------------------------------------------------------- */

export type Vec3 = [number, number, number];

export type ElementCategory =
  | "nonmetal"
  | "noble"
  | "alkali"
  | "alkaline"
  | "metalloid"
  | "halogen"
  | "transition"
  | "post";

export type ElementInfo = {
  z: number;
  symbol: string;
  name: string;
  period: number;
  group: number;
  en: number | null;
  radius: number; // raggio covalente in Å
  color: string;
  category: ElementCategory;
};

const CATEGORY_COLORS: Record<ElementCategory, [number, number, number]> = {
  // [hue, saturation, lightness] per il tema scuro
  nonmetal: [188, 88, 66],
  noble: [265, 88, 72],
  alkali: [36, 96, 64],
  alkaline: [162, 80, 60],
  metalloid: [174, 82, 62],
  halogen: [132, 78, 62],
  transition: [220, 88, 72],
  post: [305, 82, 70],
};

const COLOR_OVERRIDES: Record<string, string> = {
  H: "#f1f5f9",
  C: "#22d3ee",
  N: "#60a5fa",
  O: "#fb7185",
  F: "#4ade80",
  B: "#f472b6",
  Si: "#38bdf8",
  P: "#fb923c",
  S: "#facc15",
  Cl: "#86efac",
  Br: "#f87171",
  I: "#c084fc",
  Se: "#fde047",
  As: "#fdba74",
  He: "#a78bfa",
  Ne: "#a78bfa",
  Ar: "#c4b5fd",
  Kr: "#c084fc",
  Xe: "#c084fc",
};

function hslToHex(h: number, s: number, l: number): string {
  const sat = s / 100;
  const lig = l / 100;
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lig - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const hex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

function colorFor(symbol: string, z: number, category: ElementCategory): string {
  if (COLOR_OVERRIDES[symbol]) return COLOR_OVERRIDES[symbol];
  const [h, s, l] = CATEGORY_COLORS[category];
  const hue = (h + ((z * 37) % 46) - 23 + 360) % 360;
  return hslToHex(hue, s, l);
}

type RawElement = {
  z: number;
  symbol: string;
  name: string;
  en: number | null;
  radius: number;
  category: ElementCategory;
};

/* Periodi 1–5: una tavola compatta completa, sufficiente per tutti i casi
   didattici (idrogeno, organica, espansione del guscio, metalli di transizione). */
const RAW: RawElement[] = [
  { z: 1, symbol: "H", name: "Idrogeno", en: 2.2, radius: 0.31, category: "nonmetal" },
  { z: 2, symbol: "He", name: "Elio", en: null, radius: 0.28, category: "noble" },
  { z: 3, symbol: "Li", name: "Litio", en: 0.98, radius: 1.28, category: "alkali" },
  { z: 4, symbol: "Be", name: "Berillio", en: 1.57, radius: 0.96, category: "alkaline" },
  { z: 5, symbol: "B", name: "Boro", en: 2.04, radius: 0.84, category: "metalloid" },
  { z: 6, symbol: "C", name: "Carbonio", en: 2.55, radius: 0.76, category: "nonmetal" },
  { z: 7, symbol: "N", name: "Azoto", en: 3.04, radius: 0.71, category: "nonmetal" },
  { z: 8, symbol: "O", name: "Ossigeno", en: 3.44, radius: 0.66, category: "nonmetal" },
  { z: 9, symbol: "F", name: "Fluoro", en: 3.98, radius: 0.57, category: "halogen" },
  { z: 10, symbol: "Ne", name: "Neon", en: null, radius: 0.58, category: "noble" },
  { z: 11, symbol: "Na", name: "Sodio", en: 0.93, radius: 1.66, category: "alkali" },
  { z: 12, symbol: "Mg", name: "Magnesio", en: 1.31, radius: 1.41, category: "alkaline" },
  { z: 13, symbol: "Al", name: "Alluminio", en: 1.61, radius: 1.21, category: "post" },
  { z: 14, symbol: "Si", name: "Silicio", en: 1.9, radius: 1.11, category: "metalloid" },
  { z: 15, symbol: "P", name: "Fosforo", en: 2.19, radius: 1.07, category: "nonmetal" },
  { z: 16, symbol: "S", name: "Zolfo", en: 2.58, radius: 1.05, category: "nonmetal" },
  { z: 17, symbol: "Cl", name: "Cloro", en: 3.16, radius: 1.02, category: "halogen" },
  { z: 18, symbol: "Ar", name: "Argon", en: null, radius: 1.06, category: "noble" },
  { z: 19, symbol: "K", name: "Potassio", en: 0.82, radius: 2.03, category: "alkali" },
  { z: 20, symbol: "Ca", name: "Calcio", en: 1.0, radius: 1.76, category: "alkaline" },
  { z: 21, symbol: "Sc", name: "Scandio", en: 1.36, radius: 1.7, category: "transition" },
  { z: 22, symbol: "Ti", name: "Titanio", en: 1.54, radius: 1.6, category: "transition" },
  { z: 23, symbol: "V", name: "Vanadio", en: 1.63, radius: 1.53, category: "transition" },
  { z: 24, symbol: "Cr", name: "Cromo", en: 1.66, radius: 1.39, category: "transition" },
  { z: 25, symbol: "Mn", name: "Manganese", en: 1.55, radius: 1.39, category: "transition" },
  { z: 26, symbol: "Fe", name: "Ferro", en: 1.83, radius: 1.32, category: "transition" },
  { z: 27, symbol: "Co", name: "Cobalto", en: 1.88, radius: 1.26, category: "transition" },
  { z: 28, symbol: "Ni", name: "Nichel", en: 1.91, radius: 1.24, category: "transition" },
  { z: 29, symbol: "Cu", name: "Rame", en: 1.9, radius: 1.32, category: "transition" },
  { z: 30, symbol: "Zn", name: "Zinco", en: 1.65, radius: 1.22, category: "transition" },
  { z: 31, symbol: "Ga", name: "Gallio", en: 1.81, radius: 1.22, category: "post" },
  { z: 32, symbol: "Ge", name: "Germanio", en: 2.01, radius: 1.2, category: "metalloid" },
  { z: 33, symbol: "As", name: "Arsenico", en: 2.18, radius: 1.19, category: "metalloid" },
  { z: 34, symbol: "Se", name: "Selenio", en: 2.55, radius: 1.2, category: "nonmetal" },
  { z: 35, symbol: "Br", name: "Bromo", en: 2.96, radius: 1.2, category: "halogen" },
  { z: 36, symbol: "Kr", name: "Cripto", en: 3.0, radius: 1.16, category: "noble" },
  { z: 37, symbol: "Rb", name: "Rubidio", en: 0.82, radius: 2.2, category: "alkali" },
  { z: 38, symbol: "Sr", name: "Stronzio", en: 0.95, radius: 1.95, category: "alkaline" },
  { z: 39, symbol: "Y", name: "Ittrio", en: 1.22, radius: 1.9, category: "transition" },
  { z: 40, symbol: "Zr", name: "Zirconio", en: 1.33, radius: 1.75, category: "transition" },
  { z: 41, symbol: "Nb", name: "Niobio", en: 1.6, radius: 1.64, category: "transition" },
  { z: 42, symbol: "Mo", name: "Molibdeno", en: 2.16, radius: 1.54, category: "transition" },
  { z: 43, symbol: "Tc", name: "Tecnezio", en: 1.9, radius: 1.47, category: "transition" },
  { z: 44, symbol: "Ru", name: "Rutenio", en: 2.2, radius: 1.46, category: "transition" },
  { z: 45, symbol: "Rh", name: "Rodio", en: 2.28, radius: 1.42, category: "transition" },
  { z: 46, symbol: "Pd", name: "Palladio", en: 2.2, radius: 1.39, category: "transition" },
  { z: 47, symbol: "Ag", name: "Argento", en: 1.93, radius: 1.45, category: "transition" },
  { z: 48, symbol: "Cd", name: "Cadmio", en: 1.69, radius: 1.44, category: "transition" },
  { z: 49, symbol: "In", name: "Indio", en: 1.78, radius: 1.42, category: "post" },
  { z: 50, symbol: "Sn", name: "Stagno", en: 1.96, radius: 1.39, category: "post" },
  { z: 51, symbol: "Sb", name: "Antimonio", en: 2.05, radius: 1.39, category: "metalloid" },
  { z: 52, symbol: "Te", name: "Tellurio", en: 2.1, radius: 1.38, category: "metalloid" },
  { z: 53, symbol: "I", name: "Iodio", en: 2.66, radius: 1.39, category: "halogen" },
  { z: 54, symbol: "Xe", name: "Xeno", en: 2.6, radius: 1.4, category: "noble" },
];

const PERIOD_START = [1, 3, 11, 19, 37];
const PERIOD_GROUPS: number[][] = [
  [1],
  [1, 2, 13, 14, 15, 16, 17, 18],
  [1, 2, 13, 14, 15, 16, 17, 18],
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18],
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18],
];

export const ELEMENTS: ElementInfo[] = RAW.map((el) => {
  let period = 1;
  for (let i = PERIOD_START.length - 1; i >= 0; i--) {
    if (el.z >= PERIOD_START[i]) {
      period = i + 1;
      break;
    }
  }
  const group = PERIOD_GROUPS[period - 1][el.z - PERIOD_START[period - 1]];
  return {
    ...el,
    period,
    group,
    color: colorFor(el.symbol, el.z, el.category),
  };
});

export const ELEMENT_BY_SYMBOL: Record<string, ElementInfo> = Object.fromEntries(
  ELEMENTS.map((el) => [el.symbol, el])
);

/* -------------------------------------------------------------------------- */
/*  Ibridazioni                                                               */
/* -------------------------------------------------------------------------- */

export type HybridId =
  | "s"
  | "p"
  | "sp"
  | "sp2"
  | "sp3"
  | "sp3d"
  | "sp3d2"
  | "dsp2"
  | "d2sp3";

export type HybridInfo = {
  id: HybridId;
  label: string;
  name: string;
  geometry: string;
  angles: string;
  count: number;
  mix: string;
  mixShort: string;
  s: number;
  p: number;
  d: number;
  dirs: Vec3[];
  description: string;
  examples: string;
  tier: "base" | "classic" | "expanded" | "inner";
  unhybridized: string;
};

const T = 1 / Math.sqrt(3);
const R3 = Math.sqrt(3) / 2;

const TRIGONAL: Vec3[] = [
  [1, 0, 0],
  [-0.5, 0, R3],
  [-0.5, 0, -R3],
];

const TETRA: Vec3[] = [
  [T, T, T],
  [T, -T, -T],
  [-T, T, -T],
  [-T, -T, T],
];

const OCTA: Vec3[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

const BIPYRAMID: Vec3[] = [
  [1, 0, 0],
  [-0.5, 0, R3],
  [-0.5, 0, -R3],
  [0, 1, 0],
  [0, -1, 0],
];

const SQUARE_PLANAR: Vec3[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 0, 1],
  [0, 0, -1],
];

export const HYBRIDS: HybridInfo[] = [
  {
    id: "s",
    label: "s",
    name: "Orbitale s puro",
    geometry: "sferica",
    angles: "isotropa",
    count: 0,
    mix: "s",
    mixShort: "s",
    s: 100,
    p: 0,
    d: 0,
    dirs: [],
    description:
      "Nuvola sferica, senza direzione preferita. Non è un'ibridazione ma è lo stato di partenza: l'idrogeno usa il suo 1s per formare un legame σ.",
    examples: "H₂, H–F, C–H",
    tier: "base",
    unhybridized: "—",
  },
  {
    id: "p",
    label: "p",
    name: "Orbitali p puri",
    geometry: "tre assi ortogonali",
    angles: "90°",
    count: 6,
    mix: "pₓ + p_y + p_z",
    mixShort: "3p",
    s: 0,
    p: 100,
    d: 0,
    dirs: OCTA,
    description:
      "Tre orbitali p ortogonali, ognuno con due lobi opposti. Il lobo rivolto verso l'altro atomo forma il legame σ; gli altri restano disponibili per legami π o coppie solitarie.",
    examples: "F₂, Cl₂, O₂ (π)",
    tier: "base",
    unhybridized: "nessuno (3 p disponibili)",
  },
  {
    id: "sp",
    label: "sp",
    name: "Digonale",
    geometry: "lineare",
    angles: "180°",
    count: 2,
    mix: "s + p",
    mixShort: "s + p",
    s: 50,
    p: 50,
    d: 0,
    dirs: [
      [1, 0, 0],
      [-1, 0, 0],
    ],
    description:
      "Un orbitale s e uno p si combinano in due lobi opposti. La geometria è lineare e lascia due orbitali p perpendicolari per i legami π.",
    examples: "C₂H₂, CO₂, BeCl₂, HCN",
    tier: "classic",
    unhybridized: "2 orbitali p",
  },
  {
    id: "sp2",
    label: "sp²",
    name: "Trigonale planare",
    geometry: "trigonale planare",
    angles: "120°",
    count: 3,
    mix: "s + 2p",
    mixShort: "s + 2p",
    s: 33.3,
    p: 66.7,
    d: 0,
    dirs: TRIGONAL,
    description:
      "Tre lobi coplanari a 120°. Resta un orbitale p perpendicolare al piano, pronto a formare un legame π: è la geometria del doppio legame.",
    examples: "C₂H₄, BF₃, benzene, grafene",
    tier: "classic",
    unhybridized: "1 orbitale p",
  },
  {
    id: "sp3",
    label: "sp³",
    name: "Tetraedrica",
    geometry: "tetraedrica",
    angles: "109,5°",
    count: 4,
    mix: "s + 3p",
    mixShort: "s + 3p",
    s: 25,
    p: 75,
    d: 0,
    dirs: TETRA,
    description:
      "Quattro lobi diretti verso i vertici di un tetraedro. È la disposizione che massimizza la distanza tra le nuvole elettroniche: il carbonio saturo, l'acqua e l'ammoniaca.",
    examples: "CH₄, NH₃, H₂O, CCl₄",
    tier: "classic",
    unhybridized: "nessuno",
  },
  {
    id: "sp3d",
    label: "sp³d",
    name: "Bipiramide trigonale",
    geometry: "bipiramide trigonale",
    angles: "90° e 120°",
    count: 5,
    mix: "s + 3p + d",
    mixShort: "s + 3p + d",
    s: 20,
    p: 60,
    d: 20,
    dirs: BIPYRAMID,
    description:
      "Cinque lobi: tre equatoriali a 120° e due assiali a 90°. L'espansione del guscio usa un orbitale d e compare dal terzo periodo in poi.",
    examples: "PCl₅, PF₅, SF₄",
    tier: "expanded",
    unhybridized: "2 orbitali d",
  },
  {
    id: "sp3d2",
    label: "sp³d²",
    name: "Ottaedrica",
    geometry: "ottaedrica",
    angles: "90°",
    count: 6,
    mix: "s + 3p + 2d",
    mixShort: "s + 3p + 2d",
    s: 16.7,
    p: 50,
    d: 33.3,
    dirs: OCTA,
    description:
      "Sei lobi lungo i tre assi cartesiani. È la geometria ottaedrica dei fluoruri di zolfo e dei complessi metallici a sei coordinazioni.",
    examples: "SF₆, XeF₄, [Fe(CN)₆]³⁻",
    tier: "expanded",
    unhybridized: "1 orbitale d",
  },
  {
    id: "dsp2",
    label: "dsp²",
    name: "Quadrato planare",
    geometry: "quadrato planare",
    angles: "90°",
    count: 4,
    mix: "d + s + 2p",
    mixShort: "d + s + 2p",
    s: 25,
    p: 50,
    d: 25,
    dirs: SQUARE_PLANAR,
    description:
      "Quattro lobi complanari a 90°. Un orbitale d partecipa all'ibridazione insieme a s e due p: geometria tipica dei complessi di Pt(II) e Pd(II).",
    examples: "[PtCl₄]²⁻, [PdCl₄]²⁻",
    tier: "inner",
    unhybridized: "1 orbitale p, 1 d",
  },
  {
    id: "d2sp3",
    label: "d²sp³",
    name: "Ottaedrica interna",
    geometry: "ottaedrica (orbitali interni)",
    angles: "90°",
    count: 6,
    mix: "2d + s + 3p",
    mixShort: "2d + s + 3p",
    s: 16.7,
    p: 50,
    d: 33.3,
    dirs: OCTA,
    description:
      "Sei lobi ottaedrici costruiti con i due orbitali d interni (n−1)d. È il modello a orbitali interni dei complessi ottaedrici a basso spin.",
    examples: "[Fe(CN)₆]⁴⁻, [Co(NH₃)₆]³⁺",
    tier: "inner",
    unhybridized: "3 orbitali d esterni",
  },
];

export const HYBRID_BY_ID: Record<HybridId, HybridInfo> = Object.fromEntries(
  HYBRIDS.map((h) => [h.id, h])
) as Record<HybridId, HybridInfo>;

const DEFAULT_HYBRID: Record<string, HybridId> = {
  H: "s",
  He: "s",
  Li: "s",
  Be: "sp",
  B: "sp2",
  C: "sp3",
  N: "sp3",
  O: "sp3",
  F: "p",
  Ne: "p",
  Na: "s",
  Mg: "sp",
  Al: "sp2",
  Si: "sp3",
  P: "sp3",
  S: "sp3",
  Cl: "p",
  Ar: "p",
  K: "s",
  Ca: "sp",
  Ga: "sp2",
  Ge: "sp3",
  As: "sp3",
  Se: "sp3",
  Br: "p",
  Kr: "p",
  Rb: "s",
  Sr: "sp",
  In: "sp2",
  Sn: "sp3",
  Sb: "sp3",
  Te: "sp3",
  I: "p",
  Xe: "sp3d2",
};

export function defaultHybrid(symbol: string): HybridId {
  return DEFAULT_HYBRID[symbol] ?? (ELEMENT_BY_SYMBOL[symbol]?.category === "transition" ? "d2sp3" : "sp3");
}

/**
 * Ibridazioni rappresentabili per un elemento: gli atomi del primo periodo e
 * i metalli alcalini usano solo l'orbitale s, gli elementi del secondo periodo
 * arrivano a sp³, dal terzo periodo in poi si aprono le ibridazioni con gli
 * orbitali d (sp³d, sp³d²). dsp² e d²sp³ restano ai metalli di transizione.
 */
export function hybridsFor(symbol: string): HybridId[] {
  const el = ELEMENT_BY_SYMBOL[symbol];
  if (!el) return HYBRIDS.map((h) => h.id);
  if (el.period === 1 || el.category === "alkali") return ["s"];
  if (el.category === "alkaline") return ["s", "sp"];
  if (el.category === "transition") return HYBRIDS.map((h) => h.id);
  if (el.period === 2) return ["s", "p", "sp", "sp2", "sp3"];
  return ["s", "p", "sp", "sp2", "sp3", "sp3d", "sp3d2"];
}

/* -------------------------------------------------------------------------- */
/*  Configurazione di elettroni                                                */
/* -------------------------------------------------------------------------- */

const SUP = ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶", "⁷", "⁸", "⁹"];
const sup = (n: number) => (n === 1 ? "" : String(n).split("").map((d) => SUP[+d]).join(""));

const FILL_ORDER: Array<{ n: number; l: string; cap: number }> = [
  { n: 1, l: "s", cap: 2 },
  { n: 2, l: "s", cap: 2 },
  { n: 2, l: "p", cap: 6 },
  { n: 3, l: "s", cap: 2 },
  { n: 3, l: "p", cap: 6 },
  { n: 4, l: "s", cap: 2 },
  { n: 3, l: "d", cap: 10 },
  { n: 4, l: "p", cap: 6 },
  { n: 5, l: "s", cap: 2 },
  { n: 4, l: "d", cap: 10 },
  { n: 5, l: "p", cap: 6 },
  { n: 6, l: "s", cap: 2 },
  { n: 4, l: "f", cap: 14 },
  { n: 5, l: "d", cap: 10 },
  { n: 6, l: "p", cap: 6 },
];

const NOBLE_CORES: Array<{ z: number; label: string }> = [
  { z: 54, label: "Xe" },
  { z: 36, label: "Kr" },
  { z: 18, label: "Ar" },
  { z: 10, label: "Ne" },
  { z: 2, label: "He" },
];

/** Configurazione elettronica compatta, es. [Ar] 3d⁶ 4s². */
export function electronConfiguration(z: number): string {
  let left = z;
  const filled: Array<{ n: number; l: string; e: number }> = [];
  for (const orb of FILL_ORDER) {
    if (left <= 0) break;
    const e = Math.min(orb.cap, left);
    filled.push({ n: orb.n, l: orb.l, e });
    left -= e;
  }
  const core = NOBLE_CORES.find((c) => c.z <= z - 1);
  let list = filled;
  if (core) {
    let skip = core.z;
    list = filled
      .map((orb) => {
        const take = Math.min(orb.e, Math.max(0, skip));
        skip -= take;
        return { ...orb, e: orb.e - take };
      })
      .filter((orb) => orb.e > 0);
  }
  const parts = list
    .sort((a, b) => a.n - b.n || "spdf".indexOf(a.l) - "spdf".indexOf(b.l))
    .map((orb) => `${orb.n}${orb.l}${sup(orb.e)}`);
  return `${core ? `[${core.label}] ` : ""}${parts.join(" ")}`;
}

/* -------------------------------------------------------------------------- */
/*  Geometria                                                                  */
/* -------------------------------------------------------------------------- */

export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

export const normalize = (v: Vec3): Vec3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

export type Mat3 = [number, number, number, number, number, number, number, number, number];

export const IDENTITY: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** Matrice che ruota il versore a sul versore b (Rodrigues). */
export function rotationFromTo(a: Vec3, b: Vec3): Mat3 {
  const u = normalize(a);
  const v = normalize(b);
  const c = Math.max(-1, Math.min(1, dot(u, v)));
  if (c > 0.999999) return IDENTITY;
  let axis = cross(u, v);
  let s = Math.hypot(axis[0], axis[1], axis[2]);
  if (s < 1e-7) {
    // vettori opposti: scegli un asse perpendicolare qualsiasi
    const helper: Vec3 = Math.abs(u[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
    axis = normalize(cross(u, helper));
    s = 0;
    return [
      2 * axis[0] * axis[0] - 1,
      2 * axis[0] * axis[1],
      2 * axis[0] * axis[2],
      2 * axis[1] * axis[0],
      2 * axis[1] * axis[1] - 1,
      2 * axis[1] * axis[2],
      2 * axis[2] * axis[0],
      2 * axis[2] * axis[1],
      2 * axis[2] * axis[2] - 1,
    ];
  }
  axis = [axis[0] / s, axis[1] / s, axis[2] / s];
  const k = 1 - c;
  return [
    c + axis[0] * axis[0] * k,
    axis[0] * axis[1] * k - axis[2] * s,
    axis[0] * axis[2] * k + axis[1] * s,
    axis[1] * axis[0] * k + axis[2] * s,
    c + axis[1] * axis[1] * k,
    axis[1] * axis[2] * k - axis[0] * s,
    axis[2] * axis[0] * k - axis[1] * s,
    axis[2] * axis[1] * k + axis[0] * s,
    c + axis[2] * axis[2] * k,
  ];
}

export function applyMat3(m: Mat3, v: Vec3): Vec3 {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
}

/**
 * Ruota la geometria dell'ibridazione in modo che il lobo più vicino alla
 * direzione di legame (target) la punti esattamente.
 */
export function orientedDirs(hybrid: HybridId, target: Vec3): { dirs: Vec3[]; rotation: Mat3 } {
  const info = HYBRID_BY_ID[hybrid];
  if (!info.dirs.length) return { dirs: [], rotation: IDENTITY };
  let best = info.dirs[0];
  let bestDot = -2;
  for (const d of info.dirs) {
    const value = dot(normalize(d), normalize(target));
    if (value > bestDot) {
      bestDot = value;
      best = d;
    }
  }
  const rotation = rotationFromTo(best, target);
  return { dirs: info.dirs.map((d) => normalize(applyMat3(rotation, d))), rotation };
}

/** Coppie di vertici della gabbia geometrica (per il wireframe didattico). */
export function geometryEdges(dirs: Vec3[]): Array<[number, number]> {
  const edges: Array<[number, number]> = [];
  for (let i = 0; i < dirs.length; i++) {
    for (let j = i + 1; j < dirs.length; j++) {
      if (dot(dirs[i], dirs[j]) > -0.9) edges.push([i, j]);
    }
  }
  return edges;
}

/* -------------------------------------------------------------------------- */
/*  Legame                                                                     */
/* -------------------------------------------------------------------------- */

const ORDER_FACTOR = [1, 0.9, 0.82];

export function bondLengthPm(a: ElementInfo, b: ElementInfo, order: number): number {
  const factor = ORDER_FACTOR[Math.max(0, Math.min(2, order - 1))];
  return (a.radius + b.radius) * factor * 100;
}

export function bondLengthAngstrom(a: ElementInfo, b: ElementInfo, order: number): number {
  return bondLengthPm(a, b, order) / 100;
}

export type Polarity = {
  delta: number;
  ionicPercent: number;
  label: string;
  donor: "a" | "b" | null; // atomo con δ+
  acceptor: "a" | "b" | null; // atomo con δ−
  tone: "neutral" | "polar" | "ionic";
};

export function bondPolarity(a: ElementInfo, b: ElementInfo): Polarity {
  if (a.en == null || b.en == null) {
    return { delta: 0, ionicPercent: 0, label: "non stimabile", donor: null, acceptor: null, tone: "neutral" };
  }
  const delta = Math.abs(a.en - b.en);
  const ionicPercent = Math.max(0, Math.min(100, (1 - Math.exp(-0.25 * delta * delta)) * 100));
  const label =
    delta < 0.4
      ? "covalente puro"
      : delta < 0.9
        ? "covalente poco polare"
        : delta < 1.7
          ? "covalente polare"
          : "ionico";
  const tone = delta < 0.4 ? "neutral" : delta < 1.7 ? "polar" : "ionic";
  if (delta < 0.05) return { delta, ionicPercent, label, donor: null, acceptor: null, tone };
  const aIsLess = a.en < b.en;
  return {
    delta,
    ionicPercent,
    label,
    donor: aIsLess ? "a" : "b",
    acceptor: aIsLess ? "b" : "a",
    tone,
  };
}

/* -------------------------------------------------------------------------- */
/*  Compatibilità della coppia                                                */
/* -------------------------------------------------------------------------- */

export type BondKind = "covalente" | "covalente polare" | "ionico" | "coordinativo" | "metallico" | "noble";

export type PairSupport = {
  ok: boolean;
  maxOrder: number;
  kind: BondKind;
  label: string;
  note: string;
  metal: boolean;
};

/** Ordine di legame massimo tipico verso un singolo partner. */
const MAX_BOND_ORDER: Record<string, number> = {
  H: 1,
  He: 0,
  Li: 1,
  Be: 2,
  B: 3,
  C: 3,
  N: 3,
  O: 2,
  F: 1,
  Ne: 0,
  Na: 1,
  Mg: 2,
  Al: 3,
  Si: 2,
  P: 3,
  S: 2,
  Cl: 1,
  Ar: 0,
  K: 1,
  Ca: 2,
  Ga: 3,
  Ge: 2,
  As: 3,
  Se: 2,
  Br: 1,
  Kr: 1,
  Rb: 1,
  Sr: 2,
  In: 3,
  Sn: 2,
  Sb: 3,
  Te: 2,
  I: 1,
  Xe: 1,
};

const METAL_CATEGORIES = new Set<ElementCategory>(["alkali", "alkaline", "transition", "post"]);
const NOBLE_INERT = new Set(["He", "Ne", "Ar"]);
const NOBLE_PARTNERS: Record<string, string[]> = {
  Kr: ["F"],
  Xe: ["F", "O", "Cl"],
};

/**
 * Verifica se due elementi possono formare un legame di coppia rappresentabile
 * e con quale ordine massimo. Esclude gas nobili inerti, coppie metallo–metallo
 * e limita gli ordini a quelli tipici (C–C triplo, O–O doppio, alogeni singolo…).
 */
export function pairSupport(a: ElementInfo, b: ElementInfo): PairSupport {
  const metalA = METAL_CATEGORIES.has(a.category);
  const metalB = METAL_CATEGORIES.has(b.category);

  const noble = [a, b].find((el) => NOBLE_INERT.has(el.symbol) || NOBLE_PARTNERS[el.symbol]);
  if (noble) {
    const other = noble === a ? b : a;
    const allowed = NOBLE_PARTNERS[noble.symbol];
    if (!allowed) {
      return {
        ok: false,
        maxOrder: 0,
        kind: "noble",
        label: "nessun legame",
        note: `${noble.symbol} ha l'ottetto completo e non forma legami stabili.`,
        metal: metalA || metalB,
      };
    }
    if (!allowed.includes(other.symbol)) {
      return {
        ok: false,
        maxOrder: 0,
        kind: "noble",
        label: "nessun legame",
        note: `${noble.symbol} forma composti solo con ${allowed.join(", ")}.`,
        metal: metalA || metalB,
      };
    }
    return {
      ok: true,
      maxOrder: 1,
      kind: "covalente polare",
      label: "composto di gas nobile",
      note: `legame singolo ${noble.symbol}–${other.symbol} (composto di gas nobile).`,
      metal: false,
    };
  }

  if (metalA && metalB) {
    return {
      ok: false,
      maxOrder: 0,
      kind: "metallico",
      label: "legame metallico",
      note: "tra due metalli il legame è delocalizzato: non è una coppia σ/π.",
      metal: true,
    };
  }

  const delta = Math.abs((a.en ?? 2.2) - (b.en ?? 2.2));

  if (metalA !== metalB) {
    const transition = a.category === "transition" || b.category === "transition";
    const ionic = delta >= 1.7;
    return {
      ok: true,
      maxOrder: 1,
      kind: transition ? "coordinativo" : ionic ? "ionico" : "covalente polare",
      label: transition ? "coordinativo" : ionic ? "ionico" : "covalente polare",
      note: transition
        ? "legame di coordinazione metallo–legante: un solo legame σ."
        : ionic
          ? "ΔEN elevato: gli elettroni si trasferiscono, legame ionico."
          : "legame polare tra metallo e non metallo.",
      metal: true,
    };
  }

  const maxOrder = Math.max(
    1,
    Math.min(3, Math.min(MAX_BOND_ORDER[a.symbol] ?? 1, MAX_BOND_ORDER[b.symbol] ?? 1))
  );
  const kind: BondKind = delta < 0.4 ? "covalente" : "covalente polare";
  return {
    ok: true,
    maxOrder,
    kind,
    label: kind,
    note:
      maxOrder === 1
        ? "coppia con un solo legame σ stabile."
        : `ordine massimo ${maxOrder}: ${maxOrder === 2 ? "1 σ + 1 π" : "1 σ + 2 π"}.`,
    metal: false,
  };
}

/* -------------------------------------------------------------------------- */
/*  Preset                                                                     */
/* -------------------------------------------------------------------------- */

export type BondPreset = {
  id: string;
  name: string;
  formula: string;
  note: string;
  a: { symbol: string; hybrid: HybridId };
  b: { symbol: string; hybrid: HybridId };
  order: number;
};

export const BOND_PRESETS: BondPreset[] = [
  { id: "h2", name: "Idrogeno", formula: "H₂", note: "due orbitali 1s", a: { symbol: "H", hybrid: "s" }, b: { symbol: "H", hybrid: "s" }, order: 1 },
  { id: "ch4", name: "Metano", formula: "C–H", note: "legame σ tetraedrico", a: { symbol: "C", hybrid: "sp3" }, b: { symbol: "H", hybrid: "s" }, order: 1 },
  { id: "c2h4", name: "Etene", formula: "C=C", note: "σ + π, planare", a: { symbol: "C", hybrid: "sp2" }, b: { symbol: "C", hybrid: "sp2" }, order: 2 },
  { id: "c2h2", name: "Etino", formula: "C≡C", note: "σ + 2π, lineare", a: { symbol: "C", hybrid: "sp" }, b: { symbol: "C", hybrid: "sp" }, order: 3 },
  { id: "bf3", name: "Trifluoruro di boro", formula: "B–F", note: "sp² trigonale", a: { symbol: "B", hybrid: "sp2" }, b: { symbol: "F", hybrid: "p" }, order: 1 },
  { id: "nh3", name: "Ammoniaca", formula: "N–H", note: "sp³ con coppia solitaria", a: { symbol: "N", hybrid: "sp3" }, b: { symbol: "H", hybrid: "s" }, order: 1 },
  { id: "h2o", name: "Acqua", formula: "O–H", note: "sp³ piegata", a: { symbol: "O", hybrid: "sp3" }, b: { symbol: "H", hybrid: "s" }, order: 1 },
  { id: "pcl5", name: "Pentacloruro di fosforo", formula: "P–Cl", note: "sp³d bipiramidale", a: { symbol: "P", hybrid: "sp3d" }, b: { symbol: "Cl", hybrid: "p" }, order: 1 },
  { id: "sf6", name: "Esafluoruro di zolfo", formula: "S–F", note: "sp³d² ottaedrica", a: { symbol: "S", hybrid: "sp3d2" }, b: { symbol: "F", hybrid: "p" }, order: 1 },
  { id: "xef4", name: "Tetrafluoruro di xeno", formula: "Xe–F", note: "sp³d², due coppie", a: { symbol: "Xe", hybrid: "sp3d2" }, b: { symbol: "F", hybrid: "p" }, order: 1 },
  { id: "nacl", name: "Cloruro di sodio", formula: "Na–Cl", note: "fortemente ionico", a: { symbol: "Na", hybrid: "s" }, b: { symbol: "Cl", hybrid: "p" }, order: 1 },
  { id: "fe", name: "Complesso di ferro", formula: "Fe–N", note: "d²sp³ ottaedrica", a: { symbol: "Fe", hybrid: "d2sp3" }, b: { symbol: "N", hybrid: "sp3" }, order: 1 },
];

export function pairColors(a: ElementInfo, b: ElementInfo): { a: string; b: string; mid: string } {
  return { a: a.color, b: b.color, mid: mixHex(a.color, b.color, 0.5) };
}

export function mixHex(a: string, b: string, t: number): string {
  const parse = (hex: string) => {
    const v = hex.replace("#", "");
    const n = parseInt(v.length === 3 ? v.split("").map((c) => c + c).join("") : v, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const ca = parse(a);
  const cb = parse(b);
  const channel = (i: number) =>
    Math.round(ca[i] * (1 - t) + cb[i] * t)
      .toString(16)
      .padStart(2, "0");
  return `#${channel(0)}${channel(1)}${channel(2)}`;
}

export function hexToRgb01(hex: string): Vec3 {
  const v = hex.replace("#", "");
  const full = v.length === 3 ? v.split("").map((c) => c + c).join("") : v;
  const n = parseInt(full, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
