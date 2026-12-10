"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  Atom,
  Camera,
  Eye,
  EyeOff,
  Gauge,
  LayoutPanelLeft,
  Layers,
  Maximize2,
  Minimize2,
  Move3d,
  Orbit,
  Pause,
  Play,
  RefreshCw,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import BondViewer, { type AtomSpec, type BondViewerHandle } from "@/components/bond-viewer";
import {
  BOND_PRESETS,
  ELEMENT_BY_SYMBOL,
  ELEMENTS,
  HYBRIDS,
  HYBRID_BY_ID,
  bondLengthPm,
  bondPolarity,
  defaultHybrid,
  electronConfiguration,
  hybridsFor,
  pairSupport,
  type ElementInfo,
  type HybridId,
  type HybridInfo,
} from "@/lib/legami";
import styles from "./legami.module.css";

/* -------------------------------------------------------------------------- */

const ORDER_INFO = [
  { order: 1, label: "σ", name: "singolo", detail: "1 legame σ" },
  { order: 2, label: "σ + π", name: "doppio", detail: "1 σ + 1 π" },
  { order: 3, label: "σ + 2π", name: "triplo", detail: "1 σ + 2 π" },
];

const SPEED_PRESETS = [0.1, 0.25, 0.5, 1, 2];

const QUICK_ELEMENTS = ["H", "C", "N", "O", "F", "B", "P", "S", "Cl", "Si", "Fe", "Xe"];

function formatSpeed(value: number): string {
  return `${String(value).replace(".", ",")}×`;
}

export default function LegamiPage() {
  const [specA, setSpecA] = useState<AtomSpec>({ symbol: "C", hybrid: "sp3" });
  const [specB, setSpecB] = useState<AtomSpec>({ symbol: "H", hybrid: "s" });
  const [order, setOrder] = useState(1);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [density, setDensity] = useState(1);
  const [autoRotate, setAutoRotate] = useState(true);
  const [showGeometry, setShowGeometry] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showPanel, setShowPanel] = useState(true);
  const [showHud, setShowHud] = useState(true);
  const [showCards, setShowCards] = useState(true);
  const [progress, setProgress] = useState(0);
  const [presetId, setPresetId] = useState<string | null>("ch4");
  const [picker, setPicker] = useState<"a" | "b" | null>(null);
  const viewerRef = useRef<BondViewerHandle | null>(null);

  const elA = ELEMENT_BY_SYMBOL[specA.symbol];
  const elB = ELEMENT_BY_SYMBOL[specB.symbol];
  const hyA = HYBRID_BY_ID[specA.hybrid];
  const hyB = HYBRID_BY_ID[specB.hybrid];

  const bondPm = bondLengthPm(elA, elB, order);
  const polarity = useMemo(() => bondPolarity(elA, elB), [elA, elB]);
  const chemistry = useMemo(() => pairSupport(elA, elB), [elA, elB]);
  const orderInfo = ORDER_INFO[order - 1];
  const progressPct = Math.round(progress * 100);
  const formed = progressPct >= 100;
  const focusMode = !showPanel && !showHud && !showCards;
  const statusText = formed
    ? "Legame formato"
    : progressPct < 8
      ? "Atomi separati"
      : "Nuvole in avvicinamento";

  const formula = `${elA.symbol} ${order === 1 ? "—" : order === 2 ? "=" : "≡"} ${elB.symbol}`;

  const toggleFocus = () => {
    const next = !focusMode;
    setShowPanel(!next);
    setShowHud(!next);
    setShowCards(!next);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape") setPicker(null);
      if (e.code !== "Space") return;
      const tag = (e.target as HTMLElement | null)?.tagName ?? "";
      if (["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(tag)) return;
      e.preventDefault();
      setPlaying((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const chooseElement = (slot: "a" | "b", symbol: string) => {
    const next = { symbol, hybrid: defaultHybrid(symbol) };
    const nextEl = ELEMENT_BY_SYMBOL[symbol];
    const other = slot === "a" ? elB : elA;
    const maxOrder = pairSupport(nextEl, other).maxOrder;
    if (order > maxOrder) setOrder(Math.max(1, maxOrder));
    if (slot === "a") setSpecA(next);
    else setSpecB(next);
    setPicker(null);
    setPresetId(null);
  };

  const chooseHybrid = (slot: "a" | "b", hybrid: HybridId) => {
    if (slot === "a") setSpecA((s) => ({ ...s, hybrid }));
    else setSpecB((s) => ({ ...s, hybrid }));
    setPresetId(null);
  };

  const autoHybrid = () => {
    setSpecA((s) => ({ ...s, hybrid: defaultHybrid(s.symbol) }));
    setSpecB((s) => ({ ...s, hybrid: defaultHybrid(s.symbol) }));
    setPresetId(null);
  };

  const swap = () => {
    setSpecA(specB);
    setSpecB(specA);
    setPresetId(null);
    setProgress(0);
    viewerRef.current?.replay();
  };

  const applyPreset = (preset: (typeof BOND_PRESETS)[number]) => {
    setSpecA({ ...preset.a });
    setSpecB({ ...preset.b });
    setOrder(preset.order);
    setPresetId(preset.id);
    setPlaying(true);
    setProgress(0);
    viewerRef.current?.replay();
  };

  const replay = () => {
    setPlaying(true);
    setProgress(0);
    viewerRef.current?.replay();
  };

  const resetAll = () => {
    setSpecA({ symbol: "H", hybrid: "s" });
    setSpecB({ symbol: "H", hybrid: "s" });
    setOrder(1);
    setSpeed(1);
    setDensity(1);
    setPresetId("h2");
    setProgress(0);
    viewerRef.current?.replay();
    viewerRef.current?.resetView();
  };

  const saveImage = () => {
    const url = viewerRef.current?.capture();
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = `legame-${elA.symbol}-${elB.symbol}.png`;
    a.click();
  };

  const setBondOrder = (value: number) => {
    setOrder(value);
    setPresetId(null);
    setProgress(0);
  };

  return (
    <main className={styles.page}>
      <div className={styles.aurora} aria-hidden="true">
        <span className={styles.auroraOne} />
        <span className={styles.auroraTwo} />
        <span className={styles.auroraThree} />
      </div>
      <div className={styles.gridBg} aria-hidden="true" />

      <div className={styles.wrap}>
        {/* ------------------------------------------------------------ header */}
        <header className={styles.header}>
          <div className={styles.headerText}>
            <Link href="/" className={styles.backLink}>
              <ArrowLeft size={13} strokeWidth={2.4} /> Laboratorio
            </Link>
            <div className={styles.eyebrow}>
              <span className={styles.eyebrowDot} />
              Chimica quantistica · legami &amp; ibridazioni
            </div>
            <h1 className={styles.title}>
              Orbitali che si <span className={styles.titleAccent}>incontrano</span>
            </h1>
            <p className={styles.subtitle}>
              Scegli due atomi, la loro ibridazione e guarda le nuvole elettroniche fondersi in un
              legame. Dalla sovrapposizione <b>σ</b> alle nubi <b>π</b>: tutte le ibridazioni, da{" "}
              <b>sp</b> a <b>d²sp³</b>, in 3D.
            </p>
          </div>
          <div className={styles.headerSide}>
            <div className={styles.viewBar} role="group" aria-label="Mostra o nascondi i pannelli">
              <button
                className={styles.viewToggle}
                data-on={showHud}
                aria-pressed={showHud}
                aria-label={showHud ? "Nascondi HUD" : "Mostra HUD"}
                onClick={() => setShowHud((v) => !v)}
              >
                {showHud ? <Eye size={12} /> : <EyeOff size={12} />} HUD
              </button>
              <button
                className={styles.viewToggle}
                data-on={showPanel}
                aria-pressed={showPanel}
                aria-label={showPanel ? "Nascondi pannello controlli" : "Mostra pannello controlli"}
                onClick={() => setShowPanel((v) => !v)}
              >
                {showPanel ? <LayoutPanelLeft size={12} /> : <EyeOff size={12} />} Pannello
              </button>
              <button
                className={styles.viewToggle}
                data-on={showCards}
                aria-pressed={showCards}
                aria-label={showCards ? "Nascondi schede informative" : "Mostra schede informative"}
                onClick={() => setShowCards((v) => !v)}
              >
                {showCards ? <Eye size={12} /> : <EyeOff size={12} />} Schede
              </button>
              <button
                className={styles.focusToggle}
                data-on={focusMode}
                aria-pressed={focusMode}
                onClick={toggleFocus}
              >
                {focusMode ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
                {focusMode ? "Esci" : "Focus"}
              </button>
            </div>
            <div className={styles.headerBadges}>
              <span className={styles.badge}>
                <span className={styles.badgeDot} /> WebGL 2 · particelle
              </span>
              <span className={styles.badge}>
                <Layers size={13} /> 9 ibridazioni
              </span>
              <span className={styles.badge}>
                <Orbit size={13} /> vista 3D libera
              </span>
            </div>
          </div>
        </header>

        {/* ---------------------------------------------------------- palco */}
        <div className={styles.mainGrid} data-panel={showPanel}>
          <section className={styles.stageCard} aria-label="Simulazione 3D del legame">
            <div className={styles.stage}>
              <BondViewer
                ref={viewerRef}
                a={specA}
                b={specB}
                order={order}
                playing={playing}
                speed={speed}
                autoRotate={autoRotate}
                density={density}
                showGeometry={showGeometry}
                showLabels={showLabels}
                onProgress={setProgress}
              />

              {showHud && (
                <div className={styles.hudTop}>
                  <div className={styles.statusBox}>
                    <div className={styles.statusLine}>
                      <span className={styles.liveDot} data-on={playing} />
                      <span className={styles.statusLabel}>{statusText}</span>
                      <span className={styles.statusPct}>{progressPct}%</span>
                    </div>
                    <div className={styles.progressTrack}>
                      <span className={styles.progressFill} style={{ width: `${progressPct}%` }} />
                    </div>
                    <div className={styles.statusFoot}>
                      <span>{playing ? "simulazione attiva" : "in pausa"}</span>
                      <span>spazio = pausa</span>
                    </div>
                  </div>

                  <div className={styles.hudRight}>
                    <div className={styles.hudStats}>
                      <div className={styles.hudStat}>
                        <span>legame</span>
                        <strong>{formula}</strong>
                      </div>
                      <div className={styles.hudStat}>
                        <span>ordine</span>
                        <strong className={styles.hudAccent}>{orderInfo.label}</strong>
                      </div>
                      <div className={styles.hudStat}>
                        <span>distanza</span>
                        <strong>{bondPm.toFixed(0)} pm</strong>
                      </div>
                      <div className={styles.hudStat}>
                        <span>ΔEN</span>
                        <strong>{polarity.delta.toFixed(2)}</strong>
                      </div>
                    </div>
                    <button
                      className={styles.hudHide}
                      onClick={() => setShowHud(false)}
                      aria-label="Nascondi HUD"
                      title="Nascondi HUD"
                    >
                      <EyeOff size={12} />
                    </button>
                  </div>
                </div>
              )}

              {!chemistry.ok && (
                <div className={styles.stageWarning} role="status">
                  <ShieldAlert size={17} />
                  <div>
                    <strong>
                      {elA.symbol}–{elB.symbol}: {chemistry.label}
                    </strong>
                    <span>{chemistry.note}</span>
                  </div>
                </div>
              )}

              <div className={styles.stageToolbar}>
                <button
                  className={`${styles.toolBtn} ${styles.toolPrimary}`}
                  onClick={() => setPlaying((v) => !v)}
                  aria-label={playing ? "Metti in pausa" : "Riprendi"}
                >
                  {playing ? <Pause size={14} /> : <Play size={14} />}
                  {playing ? "Pausa" : "Riprendi"}
                </button>
                <button className={styles.toolBtn} onClick={replay}>
                  <RefreshCw size={14} /> Riforma
                </button>
                <button className={styles.toolBtn} onClick={() => viewerRef.current?.resetView()}>
                  <Move3d size={14} /> Vista
                </button>
                <button className={styles.toolBtn} onClick={saveImage}>
                  <Camera size={14} /> PNG
                </button>
                <div className={styles.speedQuick} role="group" aria-label="Velocità simulazione">
                  {SPEED_PRESETS.filter((value) => value <= 1).map((value) => (
                    <button
                      key={value}
                      className={styles.speedQuickBtn}
                      data-active={Math.abs(speed - value) < 0.001}
                      onClick={() => setSpeed(value)}
                      title={`Velocità ${formatSpeed(value)}`}
                    >
                      {formatSpeed(value)}
                    </button>
                  ))}
                </div>
                <div className={styles.toolSpacer} />
                <button
                  className={styles.toolBtn}
                  data-active={autoRotate}
                  onClick={() => setAutoRotate((v) => !v)}
                  aria-pressed={autoRotate}
                >
                  <Orbit size={14} /> Auto-rotazione
                </button>
              </div>
            </div>

            <div className={styles.stageFoot}>
              <div className={styles.legendRow}>
                <span className={styles.legendItem}>
                  <span className={styles.legendDot} style={{ background: elA.color, color: elA.color }} />
                  <b>{elA.symbol}</b> · {hyA.label}
                </span>
                <span className={styles.legendArrow}>+</span>
                <span className={styles.legendItem}>
                  <span className={styles.legendDot} style={{ background: elB.color, color: elB.color }} />
                  <b>{elB.symbol}</b> · {hyB.label}
                </span>
                <span className={styles.legendArrow}>→</span>
                <span className={styles.legendItem}>
                  <span className={styles.legendBond}>{orderInfo.label}</span>
                  {orderInfo.detail}
                </span>
              </div>
              <span className={styles.stageFootNote}>
                {hyA.geometry} + {hyB.geometry}
              </span>
            </div>
          </section>

          {/* ------------------------------------------------------- pannello */}
          {showPanel && (
          <aside className={styles.panel} aria-label="Controlli del simulatore">
            <section className={styles.section}>
              <div className={styles.sectionHead}>
                <div className={styles.sectionTitle}>
                  <Atom size={14} /> Coppia di atomi
                </div>
                <button
                  className={styles.panelHide}
                  onClick={() => setShowPanel(false)}
                  aria-label="Nascondi pannello controlli"
                  title="Nascondi pannello"
                >
                  <EyeOff size={13} />
                </button>
              </div>

              <div className={styles.atomPair}>
                <AtomCard
                  label="Atomo A"
                  element={elA}
                  hybrid={hyA}
                  onClick={() => setPicker("a")}
                />
                <button className={styles.swapBtn} onClick={swap} aria-label="Scambia gli atomi">
                  <ArrowLeftRight size={15} />
                </button>
                <AtomCard
                  label="Atomo B"
                  element={elB}
                  hybrid={hyB}
                  onClick={() => setPicker("b")}
                />
              </div>
              <p className={styles.sectionNote}>
                Clicca una scheda per scegliere l&apos;elemento dalla tavola periodica.
              </p>

              <div className={styles.chemBox} data-ok={chemistry.ok} data-kind={chemistry.kind}>
                {chemistry.ok ? <ShieldCheck size={15} /> : <ShieldAlert size={15} />}
                <div>
                  <strong>{chemistry.ok ? chemistry.label : "coppia non rappresentabile"}</strong>
                  <span>{chemistry.note}</span>
                </div>
              </div>
            </section>

            <section className={styles.section}>
              <div className={styles.sectionHead}>
                <div className={styles.sectionTitle}>
                  <Layers size={14} /> Ibridazione
                </div>
                <button className={styles.textBtn} onClick={autoHybrid}>
                  Auto
                </button>
              </div>

              <HybridPicker
                label={`A · ${elA.symbol}`}
                symbol={elA.symbol}
                color={elA.color}
                value={specA.hybrid}
                onChange={(id) => chooseHybrid("a", id)}
                info={hyA}
              />
              <HybridPicker
                label={`B · ${elB.symbol}`}
                symbol={elB.symbol}
                color={elB.color}
                value={specB.hybrid}
                onChange={(id) => chooseHybrid("b", id)}
                info={hyB}
              />
              <p className={styles.sectionNote}>
                Le ibridazioni disponibili dipendono dall&apos;elemento: <b>s</b> e <b>p</b> per gli
                atomi senza orbitali d, fino a <b>sp³d²</b> e <b>d²sp³</b> per gli elementi che li
                possiedono.
              </p>
            </section>

            <section className={styles.section}>
              <div className={styles.sectionHead}>
                <div className={styles.sectionTitle}>
                  <Zap size={14} /> Ordine di legame
                </div>
                <span className={styles.sectionTag}>{orderInfo.name}</span>
              </div>
              <div className={styles.orderRow}>
                {ORDER_INFO.map((item) => {
                  const unavailable = item.order > chemistry.maxOrder;
                  return (
                    <button
                      key={item.order}
                      className={styles.orderBtn}
                      data-active={order === item.order}
                      disabled={unavailable}
                      title={
                        unavailable
                          ? `${elA.symbol}–${elB.symbol} non forma questo ordine di legame (max ${chemistry.maxOrder || "nessuno"}).`
                          : item.detail
                      }
                      onClick={() => setBondOrder(item.order)}
                    >
                      <strong>{item.label}</strong>
                      <span>{item.detail}</span>
                    </button>
                  );
                })}
              </div>

              <div className={styles.polarityBox}>
                <div className={styles.polarityHead}>
                  <span>Polarità</span>
                  <span className={styles.polarityLabel} data-tone={polarity.tone}>
                    {polarity.label}
                  </span>
                </div>
                <div className={styles.polarityTrack}>
                  <span className={styles.polarityZone} data-zone="neutral" />
                  <span className={styles.polarityZone} data-zone="polar" />
                  <span className={styles.polarityZone} data-zone="ionic" />
                  <span
                    className={styles.polarityMarker}
                    style={{ left: `${Math.min(100, (polarity.delta / 3.4) * 100)}%` }}
                  />
                </div>
                <div className={styles.polarityFoot}>
                  <span>ΔEN {polarity.delta.toFixed(2)}</span>
                  <span>{polarity.ionicPercent.toFixed(0)}% carattere ionico</span>
                </div>
                {polarity.donor && (
                  <div className={styles.partialRow}>
                    <span className={styles.partial} data-sign="plus">
                      δ+ {polarity.donor === "a" ? elA.symbol : elB.symbol}
                    </span>
                    <span className={styles.partial} data-sign="minus">
                      δ− {polarity.acceptor === "a" ? elA.symbol : elB.symbol}
                    </span>
                  </div>
                )}
              </div>
            </section>

            <section className={styles.section}>
              <div className={styles.sectionHead}>
                <div className={styles.sectionTitle}>
                  <Gauge size={14} /> Simulazione
                </div>
                <span className={styles.sectionTag}>{formatSpeed(speed)}</span>
              </div>

              <Range
                label="Velocità"
                value={speed}
                min={0.1}
                max={2}
                step={0.01}
                display={formatSpeed(speed)}
                onChange={setSpeed}
              />
              <div className={styles.speedRow} role="group" aria-label="Velocità preimpostate">
                {SPEED_PRESETS.map((value) => (
                  <button
                    key={value}
                    className={styles.speedChip}
                    data-active={Math.abs(speed - value) < 0.001}
                    onClick={() => setSpeed(value)}
                  >
                    {formatSpeed(value)}
                  </button>
                ))}
              </div>
              <Range
                label="Densità della nuvola"
                value={density}
                min={0.4}
                max={1.8}
                step={0.05}
                display={density.toFixed(2)}
                onChange={setDensity}
              />

              <div className={styles.toggleList}>
                <Toggle
                  label="Rotazione automatica"
                  checked={autoRotate}
                  onChange={() => setAutoRotate((v) => !v)}
                />
                <Toggle
                  label="Gabbia geometrica"
                  checked={showGeometry}
                  onChange={() => setShowGeometry((v) => !v)}
                />
                <Toggle
                  label="Etichette degli atomi"
                  checked={showLabels}
                  onChange={() => setShowLabels((v) => !v)}
                />
              </div>

              <div className={styles.resetRow}>
                <button className={styles.resetBtn} onClick={resetAll}>
                  <RefreshCw size={13} /> Ripristina tutto
                </button>
                <span className={styles.kbdHint}>
                  <kbd>spazio</kbd> pausa
                </span>
              </div>
            </section>

            <section className={styles.section}>
              <div className={styles.sectionHead}>
                <div className={styles.sectionTitle}>
                  <Sparkles size={14} /> Scenari rapidi
                </div>
              </div>
              <div className={styles.presetGrid}>
                {BOND_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    className={styles.presetBtn}
                    data-active={presetId === preset.id}
                    onClick={() => applyPreset(preset)}
                  >
                    <span className={styles.presetFormula}>{preset.formula}</span>
                    <span className={styles.presetName}>{preset.name}</span>
                    <span className={styles.presetNote}>{preset.note}</span>
                  </button>
                ))}
              </div>
            </section>
          </aside>
          )}
        </div>

        {/* ---------------------------------------------------------- schede */}
        {showCards && (
          <div className={styles.infoGrid}>
            <HybridDetailCard label="Atomo A" element={elA} hybrid={hyA} accent={elA.color} />
            <HybridDetailCard label="Atomo B" element={elB} hybrid={hyB} accent={elB.color} />
            <BondDetailCard
              elA={elA}
              elB={elB}
              order={order}
              bondPm={bondPm}
              polarity={polarity}
              formula={formula}
              chemistry={chemistry}
            />
          </div>
        )}

        <footer className={styles.footer}>
          <span>
            Simulatore didattico · nuvole elettroniche particellari · geometrie VSEPR semplificate
          </span>
          <span>trascina = rotazione · rotella = zoom · spazio = pausa</span>
        </footer>
      </div>

      {/* ------------------------------------------------------- selettore */}
      {picker && (
        <div className={styles.modalBackdrop} onClick={() => setPicker(null)}>
          <div
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-label={`Scegli l'atomo ${picker.toUpperCase()}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHead}>
              <div>
                <div className={styles.modalKicker}>
                  {picker === "a" ? "Atomo A" : "Atomo B"}
                </div>
                <h2 className={styles.modalTitle}>Scegli l&apos;elemento</h2>
              </div>
              <button className={styles.modalClose} onClick={() => setPicker(null)}>
                Chiudi
              </button>
            </div>

            <div className={styles.quickRow}>
              {QUICK_ELEMENTS.map((symbol) => {
                const el = ELEMENT_BY_SYMBOL[symbol];
                const active = (picker === "a" ? specA : specB).symbol === symbol;
                return (
                  <button
                    key={symbol}
                    className={styles.quickChip}
                    data-active={active}
                    style={{ "--el": el.color } as CSSProperties}
                    onClick={() => chooseElement(picker, symbol)}
                  >
                    <strong>{symbol}</strong>
                    <span>{el.name}</span>
                  </button>
                );
              })}
            </div>

            <div className={styles.periodicScroll}>
              <div className={styles.periodicTable}>
                {ELEMENTS.map((el) => {
                  const active = (picker === "a" ? specA : specB).symbol === el.symbol;
                  return (
                    <button
                      key={el.z}
                      className={styles.elementCell}
                      data-active={active}
                      data-category={el.category}
                      style={
                        {
                          gridColumn: el.group,
                          gridRow: el.period,
                          "--el": el.color,
                        } as CSSProperties
                      }
                      onClick={() => chooseElement(picker, el.symbol)}
                      title={`${el.name} · Z ${el.z} · EN ${el.en ?? "—"}`}
                    >
                      <span className={styles.elementZ}>{el.z}</span>
                      <span className={styles.elementSymbol}>{el.symbol}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={styles.modalFoot}>
              <span>Periodi 1–5 · 54 elementi</span>
              <span>il colore identifica l&apos;elemento nella nuvola 3D</span>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

/* -------------------------------------------------------------------------- */
/*  Componenti                                                                 */
/* -------------------------------------------------------------------------- */

function AtomCard({
  label,
  element,
  hybrid,
  onClick,
}: {
  label: string;
  element: ElementInfo;
  hybrid: HybridInfo;
  onClick: () => void;
}) {
  return (
    <button
      className={styles.atomCard}
      style={{ "--el": element.color } as CSSProperties}
      onClick={onClick}
      aria-label={`${label}: ${element.name}, ${hybrid.name}. Cambia elemento`}
    >
      <span className={styles.atomLabel}>{label}</span>
      <span className={styles.atomSymbol}>{element.symbol}</span>
      <span className={styles.atomName}>{element.name}</span>
      <span className={styles.atomMeta}>
        Z {element.z} · {hybrid.label}
      </span>
      <span className={styles.atomChange}>cambia</span>
    </button>
  );
}

function HybridPicker({
  label,
  symbol,
  color,
  value,
  onChange,
  info,
}: {
  label: string;
  symbol: string;
  color: string;
  value: HybridId;
  onChange: (id: HybridId) => void;
  info: HybridInfo;
}) {
  const allowed = hybridsFor(symbol);
  return (
    <div className={styles.hybridPicker}>
      <div className={styles.hybridHead}>
        <span className={styles.hybridAtom} style={{ background: color, color }} />
        <b>{label}</b>
        <span className={styles.hybridCurrent}>{info.geometry}</span>
      </div>
      <div className={styles.hybridChips}>
        {HYBRIDS.filter((hybrid) => allowed.includes(hybrid.id)).map((hybrid) => (
          <button
            key={hybrid.id}
            className={styles.hybridChip}
            data-active={value === hybrid.id}
            style={{ "--el": color } as CSSProperties}
            onClick={() => onChange(hybrid.id)}
            title={`${hybrid.name} · ${hybrid.geometry} · ${hybrid.angles}`}
          >
            {hybrid.label}
          </button>
        ))}
      </div>
      <div className={styles.hybridMeta}>
        <span>
          {info.count === 0 ? "nuvola sferica" : `${info.count} lobi`} · {info.angles}
        </span>
        <span>{info.mixShort}</span>
      </div>
    </div>
  );
}

function Range({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className={styles.rangeField}>
      <span className={styles.rangeHead}>
        <span>{label}</span>
        <span className={styles.rangeValue}>{display}</span>
      </span>
      <input
        className={styles.range}
        style={{ "--fill": `${((value - min) / (max - min)) * 100}%` } as CSSProperties}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button className={styles.toggleRow} onClick={onChange} role="switch" aria-checked={checked}>
      <span>{label}</span>
      <span className={styles.switch} data-on={checked}>
        <span />
      </span>
    </button>
  );
}

function HybridDetailCard({
  label,
  element,
  hybrid,
  accent,
}: {
  label: string;
  element: ElementInfo;
  hybrid: HybridInfo;
  accent: string;
}) {
  return (
    <section className={styles.infoCard} style={{ "--el": accent } as CSSProperties}>
      <div className={styles.infoCardHead}>
        <div>
          <div className={styles.infoKicker}>{label}</div>
          <div className={styles.infoTitle}>
            {element.symbol} <span>{hybrid.label}</span>
          </div>
        </div>
        <span className={styles.infoTag} style={{ color: accent }}>
          {hybrid.geometry}
        </span>
      </div>

      <div className={styles.infoVisual}>
        <HybridGlyph hybrid={hybrid} color={accent} size={118} />
        <div className={styles.infoStats}>
          <div className={styles.infoStat}>
            <span>Lobi</span>
            <strong>{hybrid.count === 0 ? "sfera" : hybrid.count}</strong>
          </div>
          <div className={styles.infoStat}>
            <span>Angoli</span>
            <strong>{hybrid.angles}</strong>
          </div>
          <div className={styles.infoStat}>
            <span>Composizione</span>
            <strong>{hybrid.mix}</strong>
          </div>
          <div className={styles.infoStat}>
            <span>Orbitali liberi</span>
            <strong>{hybrid.unhybridized}</strong>
          </div>
        </div>
      </div>

      <p className={styles.infoText}>{hybrid.description}</p>
      <div className={styles.infoExamples}>
        <span>Esempi</span>
        {hybrid.examples}
      </div>
    </section>
  );
}

function BondDetailCard({
  elA,
  elB,
  order,
  bondPm,
  polarity,
  formula,
  chemistry,
}: {
  elA: ElementInfo;
  elB: ElementInfo;
  order: number;
  bondPm: number;
  polarity: ReturnType<typeof bondPolarity>;
  formula: string;
  chemistry: ReturnType<typeof pairSupport>;
}) {
  const orderInfo = ORDER_INFO[order - 1];
  return (
    <section className={styles.infoCard}>
      <div className={styles.infoCardHead}>
        <div>
          <div className={styles.infoKicker}>Scheda del legame</div>
          <div className={styles.infoTitle}>
            <span className={styles.bondFormula}>{formula}</span>
          </div>
        </div>
        <span className={styles.infoTag}>{orderInfo.name}</span>
      </div>

      <div className={styles.bondMetrics}>
        <div className={styles.bondMetric}>
          <span>Lunghezza</span>
          <strong>
            {bondPm.toFixed(0)} <small>pm</small>
          </strong>
        </div>
        <div className={styles.bondMetric}>
          <span>Δ elettronegatività</span>
          <strong>{polarity.delta.toFixed(2)}</strong>
        </div>
        <div className={styles.bondMetric}>
          <span>Carattere ionico</span>
          <strong>
            {polarity.ionicPercent.toFixed(0)} <small>%</small>
          </strong>
        </div>
        <div className={styles.bondMetric}>
          <span>Ordine</span>
          <strong>{order}</strong>
        </div>
      </div>

      <div className={styles.bondCharacter} data-tone={polarity.tone}>
        <ScanLine size={15} />
        <div>
          <strong>{polarity.label}</strong>
          <span>
            {polarity.tone === "neutral"
              ? "gli elettroni sono condivisi in modo quasi simmetrico"
              : polarity.tone === "polar"
                ? "la nuvola si sposta verso l'atomo più elettronegativo"
                : "il trasferimento elettronico è quasi completo"}
          </span>
        </div>
      </div>

      <div className={styles.bondChemistry} data-ok={chemistry.ok}>
        {chemistry.ok ? <ShieldCheck size={14} /> : <ShieldAlert size={14} />}
        <div>
          <strong>{chemistry.label}</strong>
          <span>{chemistry.note}</span>
        </div>
      </div>

      <div className={styles.configList}>
        <div className={styles.configRow}>
          <span className={styles.configAtom} style={{ color: elA.color }}>
            {elA.symbol}
          </span>
          <span className={styles.configText}>{electronConfiguration(elA.z)}</span>
        </div>
        <div className={styles.configRow}>
          <span className={styles.configAtom} style={{ color: elB.color }}>
            {elB.symbol}
          </span>
          <span className={styles.configText}>{electronConfiguration(elB.z)}</span>
        </div>
      </div>
    </section>
  );
}

function HybridGlyph({
  hybrid,
  color,
  size = 108,
}: {
  hybrid: HybridInfo;
  color: string;
  size?: number;
}) {
  const id = useId().replace(/:/g, "");
  const center = 60;
  const cy = 48;
  const radius = 31;

  if (!hybrid.dirs.length) {
    return (
      <svg width={size} height={size * 0.84} viewBox="0 0 120 100" aria-hidden="true">
        <defs>
          <radialGradient id={`sph-${id}`}>
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
            <stop offset="25%" stopColor={color} stopOpacity="0.8" />
            <stop offset="70%" stopColor={color} stopOpacity="0.18" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx={center} cy={cy} r={34} fill={`url(#sph-${id})`} />
        <circle cx={center} cy={cy} r={21} fill="none" stroke={color} strokeOpacity="0.4" />
        <circle cx={center} cy={cy} r={3.4} fill="#ffffff" />
      </svg>
    );
  }

  return (
    <svg width={size} height={size * 0.84} viewBox="0 0 120 100" aria-hidden="true">
      <defs>
        <radialGradient id={`core-${id}`}>
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="45%" stopColor={color} />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={center} cy={cy} r={13} fill={`url(#core-${id})`} opacity="0.7" />
      {hybrid.dirs.map((dir, index) => {
        const px = dir[0] + dir[2] * 0.45;
        const py = -dir[1] + dir[2] * 0.2;
        const length = Math.hypot(px, py) || 1;
        const x = center + (px / length) * radius;
        const y = cy + (py / length) * radius;
        const depth = 0.42 + (dir[2] * 0.5 + 0.5) * 0.58;
        const tipX = center + (px / length) * (radius + 4);
        const tipY = cy + (py / length) * (radius + 4);
        return (
          <g key={index} opacity={depth}>
            <line
              x1={center}
              y1={cy}
              x2={x}
              y2={y}
              stroke={color}
              strokeWidth="10"
              strokeLinecap="round"
              opacity="0.16"
            />
            <line
              x1={center}
              y1={cy}
              x2={x}
              y2={y}
              stroke={color}
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.72"
            />
            <circle cx={x} cy={y} r="4.6" fill={color} opacity="0.2" />
            <circle cx={tipX} cy={tipY} r="2.2" fill={color} opacity="0.9" />
          </g>
        );
      })}
      <circle cx={center} cy={cy} r="3.2" fill="#ffffff" />
    </svg>
  );
}
