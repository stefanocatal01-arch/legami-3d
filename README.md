# Legami 3D

Simulatore interattivo dei legami chimici e delle ibridazioni orbitali, costruito con Next.js e WebGL 2 puro (senza three.js). Le nuvole elettroniche sono disegnate come centinaia di migliaia di particelle additive, con nuclei luminosi, legami σ, nubi π e geometrie VSEPR.

## Cosa si può fare

- Scegliere due atomi dalla tavola periodica (54 elementi, periodi 1–5).
- Esplorare tutte le ibridazioni: `s`, `p`, `sp`, `sp²`, `sp³`, `sp³d`, `sp³d²`, `dsp²`, `d²sp³` — filtrate in base all'elemento.
- Scegliere l'ordine di legame (σ, σ+π, σ+2π) rispettando i limiti reali della coppia.
- Mettere in pausa la simulazione e ruotare/zoomare liberamente in 3D.
- Ridurre la velocità a 0,1×, 0,25×, 0,5× (o accelerare fino a 2×).
- Nascondere HUD, pannello controlli e schede con un clic, oppure passare alla modalità Focus.
- Leggere polarità, ΔEN, carattere ionico, lunghezza e configurazione elettronica.
- Usare i preset: H₂, CH₄, C₂H₄, C₂H₂, BF₃, NH₃, H₂O, PCl₅, SF₆, XeF₄, NaCl, Fe–N.

## Avvio in locale

```bash
npm install
npm run dev
```

Apri <http://localhost:3000/legami>.

## Build statica

```bash
npm run build
```

L'export statico viene generato in `out/`. Per servirlo sotto un sottopercorso (come GitHub Pages):

```bash
NEXT_PUBLIC_BASE_PATH=/legami-3d npm run build
```

## Deploy su GitHub Pages

Il workflow `.github/workflows/deploy.yml` pubblica automaticamente `out/` a ogni push su `main`. Dopo il primo push, imposta in **Settings → Pages → Build and deployment → Source: GitHub Actions**.

La pagina è online su:

- <https://stefanocatal01-arch.github.io/legami-3d/> (landing)
- <https://stefanocatal01-arch.github.io/legami-3d/legami/> (simulatore)

## Comandi della scena

| Azione | Comando |
| --- | --- |
| Pausa / riprendi | `Spazio` oppure pulsante Pausa |
| Rotazione | trascina con il mouse |
| Zoom | rotella del mouse |
| Riformare il legame | pulsante Riforma |
| Salvare un PNG | pulsante PNG |
| Velocità | pulsanti 0,1× · 0,25× · 0,5× · 1× o slider |

## Struttura

```text
src/app/page.tsx              landing
src/app/legami/page.tsx       interfaccia del simulatore
src/app/legami/legami.module.css
src/components/bond-viewer.tsx  renderer WebGL2 e overlay
src/lib/legami.ts             modello chimico, geometrie, preset
```

## Note didattiche

Le geometrie sono semplificate e i valori (lunghezze, elettronegatività, carattere ionico) sono tipici, pensati per la didattica. Le coppie non compatibili (gas nobili inerti, metallo–metallo) vengono segnalate e l'ordine di legame è limitato a quello chimicamente plausibile.
