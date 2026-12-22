"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { LABS, LAB_GROUPS, thumbnail, type LabGroup } from "./catalog";
import styles from "./index.module.css";

export default function LabIndex() {
  const [group, setGroup] = useState<LabGroup>("Todos");
  const visible = LABS.filter((lab) => group === "Todos" || lab.group === group);
  return <main className={styles.page}>
    <div className={styles.content}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand}>POINT <span>&</span> CLICK <small>/ LAB</small></Link>
        <Link href="/adventure" className={styles.back}>Volver a la aventura <span aria-hidden="true">↗</span></Link>
      </header>
      <section className={styles.hero} aria-labelledby="lab-title">
        <div className={styles.intro}>
          <p className={styles.eyebrow}>EL TALLER DEL MOTOR</p>
          <h1 id="lab-title">Laboratorios<span aria-hidden="true">_</span></h1>
          <p>Un lugar para probar cómo se ve y se mueve nuestra aventura. Abre una escena, ajusta sus controles y compara el resultado.</p>
          <a href="#catalogo" className={styles.browse}>Explorar los {LABS.length} labs <span aria-hidden="true">↓</span></a>
        </div>
        <Link href="/lab/relighting" className={styles.feature}>
          <div className={styles.windowBar}><span><i /> EN LA MESA DE PRUEBAS</span><span aria-hidden="true">↗</span></div>
          <div className={styles.featureImage}><Image src={thumbnail("relighting")} alt="David iluminado por la linterna y las luces de la mina" width={960} height={540} preload sizes="(max-width: 760px) 100vw, 55vw" /></div>
          <div className={styles.featureCopy}><div><small>LUZ · VOLUMEN · SOMBRAS</small><h2>Iluminación integrada</h2></div><span className={styles.open}>Abrir lab <span aria-hidden="true">↗</span></span></div>
        </Link>
      </section>
      <section id="catalogo" className={styles.catalog} aria-labelledby="catalog-title">
        <div className={styles.catalogHeading}><h2 id="catalog-title">Todos los bancos de pruebas</h2><span aria-live="polite">{visible.length} {visible.length === 1 ? "laboratorio" : "laboratorios"}</span></div>
        <div className={styles.filters} role="group" aria-label="Filtrar laboratorios por tema">
          {LAB_GROUPS.map((item) => <button key={item} type="button" aria-pressed={group === item} onClick={() => setGroup(item)}>{item}</button>)}
        </div>
        <div className={styles.grid}>
          {visible.map((lab) => <Link key={lab.slug} href={`/lab/${lab.slug}`} className={styles.card} data-lab={lab.slug}>
            <div className={styles.cardImage}><Image src={thumbnail(lab.slug)} alt="" width={640} height={360} sizes="(max-width: 580px) 100vw, (max-width: 1000px) 50vw, 33vw" /><span className={styles.category}>{lab.group}</span></div>
            <div className={styles.cardCopy}><h3>{lab.title}<span aria-hidden="true">↗</span></h3><p>{lab.description}</p></div>
            <div className={styles.route}>/lab/{lab.slug}<span aria-hidden="true">ABRIR</span></div>
          </Link>)}
        </div>
      </section>
      <footer className={styles.footer}><span>POINT & CLICK ENGINE</span><p>De la prueba a la aventura.</p><Link href="/adventure">Entrar en la aventura ↗</Link></footer>
    </div>
  </main>;
}
