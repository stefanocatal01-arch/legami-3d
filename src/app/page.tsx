import Link from "next/link";
import styles from "./landing.module.css";

export default function Home() {
  return (
    <main className={styles.page}>
      <div className={styles.aurora} aria-hidden="true" />
      <div className={styles.grid} aria-hidden="true" />

      <section className={styles.card}>
        <span className={styles.kicker}>
          <span className={styles.dot} /> Chimica quantistica · WebGL 2
        </span>

        <h1 className={styles.title}>
          Orbitali che si <span>incontrano</span>
        </h1>

        <p className={styles.lead}>
          Scegli due atomi, la loro ibridazione e guarda le nuvole elettroniche fondersi in un
          legame. Dalla sovrapposizione <b>σ</b> alle nubi <b>π</b>: tutte le ibridazioni, da{" "}
          <b>sp</b> a <b>d²sp³</b>, in 3D.
        </p>

        <Link className={styles.cta} href="/legami">
          Apri il simulatore <span aria-hidden="true">→</span>
        </Link>

        <ul className={styles.features}>
          <li>
            <b>9 ibridazioni</b>
            <span>s, p, sp, sp², sp³, sp³d, sp³d², dsp², d²sp³</span>
          </li>
          <li>
            <b>54 elementi</b>
            <span>tavola periodica interattiva, periodi 1–5</span>
          </li>
          <li>
            <b>Vista libera</b>
            <span>pausa, rotazione 3D, zoom e velocità da 0,1×</span>
          </li>
        </ul>
      </section>

      <footer className={styles.footer}>
        Simulatore didattico · nuvole elettroniche particellari · geometrie VSEPR semplificate
      </footer>
    </main>
  );
}
