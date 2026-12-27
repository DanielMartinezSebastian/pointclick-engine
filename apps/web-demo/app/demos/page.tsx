import type { Metadata } from "next";
import Link from "next/link";
import styles from "./demos.module.css";

export const metadata: Metadata = { title: "Demos del motor" };

const DEMOS = [
  {
    href: "/demos/bass",
    title: "Beneath a Steel Sky · Aventura",
    text: "La aventura completa, de la introducción a los créditos: fábrica, Belle Vue, Hyde Park, metro y espacio de LINC.",
    tags: ["aventura", "completa", "freeware"],
  },
  {
    href: "/demos/queen",
    title: "Flight of the Amazon Queen · Aventura",
    text: "Otra aventura clásica entera sobre el motor: 77 salas, panel de verbos y diario originales, voces en inglés y textos en español.",
    tags: ["aventura", "completa", "freeware"],
  },
  {
    href: "/demos/bass-opening",
    title: "Beneath a Steel Sky · Comienzo",
    text: "La introducción del CD y las primeras tres pantallas: recoge la barra, abre la puerta y devuelve la vida a Joey.",
    tags: ["aventura", "cinemática", "freeware"],
  },
  {
    href: "/demos/bass-ref",
    title: "Referencia · Beneath a Steel Sky",
    text: "Dos salas del freeware original, con Foster, Joey, sus diálogos y su música, para comparar el motor con una aventura real.",
    tags: ["referencia", "freeware", "pixel art"],
  },
  {
    href: "/demos/observatory",
    title: "El observatorio apagado",
    text: "Aventura clásica original: inventario, combinar objetos, diálogos con opciones y una verja que solo se abre con un café.",
    tags: ["aventura", "puzzles", "diálogos"],
  },
  {
    href: "/demos/night-forest",
    title: "Bosque nocturno",
    text: "Once planos de parallax, un castillo que se descubre entre los árboles, farol de mano, luciérnagas, bruma y haces de luna.",
    tags: ["parallax", "luz", "clima"],
  },
  {
    href: "/demos/city-cinematic",
    title: "Mini ciudad · cinemática 2.5D",
    text: "Un coche con dos faros reales del motor: las columnas y las farolas tapan su luz y la proyectan en sombra.",
    tags: ["cinemática", "sombras", "sprites"],
  },
] as const;

export default function Page() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>Demos del motor</h1>
        <p>Escenas independientes para ver lo que hace el motor. Funcionan también desde el móvil.</p>
      </header>
      <ul className={styles.list}>
        {DEMOS.map((demo) => (
          <li key={demo.href}>
            <Link href={demo.href} className={styles.card}>
              <h2>{demo.title}</h2>
              <p>{demo.text}</p>
              <span className={styles.tags}>{demo.tags.map((tag) => <small key={tag}>{tag}</small>)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className={styles.back}><Link href="/">← Inicio</Link></p>
    </main>
  );
}
