import type { Metadata } from "next";
import Link from "next/link";
import styles from "./demos.module.css";

export const metadata: Metadata = { title: "Demos · Point & Click Engine" };

const DEMOS = [
  {
    href: "/demos/bass",
    title: "Beneath a Steel Sky",
    text: "The whole adventure, from the introduction to the credits: factory, Belle Vue, Hyde Park, the underground and LINC-space. In seven languages.",
    tags: ["adventure", "complete", "freeware"],
  },
  {
    href: "/demos/queen",
    title: "Flight of the Amazon Queen",
    text: "Another complete classic: hotel, jungle and zeppelin, with its verb panel, its journal and its voices. In English and Spanish.",
    tags: ["adventure", "complete", "freeware"],
  },
  {
    href: "/demos/last-light",
    title: "The Last Light",
    text: "A robot fell asleep, the lighthouse went dark, and a ship is coming. An original story of five minutes: 3D models and paintings turned into exact pixel art by our own lab, and lit by the engine. In English and Spanish.",
    tags: ["original", "pixel art", "light"],
  },
  {
    href: "/demos/out-of-signal",
    title: "Out of Signal",
    text: "A closed television station, a broadcast that nobody can stop, and a shadow that does not remember her name. Three rooms in three dimensions painted in four tones, and a trail that breaks them. In Spanish.",
    tags: ["original", "3D", "horror"],
  },
  {
    href: "/demos/bass-opening",
    title: "Beneath a Steel Sky · Opening",
    text: "The CD introduction and the first three screens: take the bar, open the door and bring Joey back to life. In Spanish.",
    tags: ["adventure", "cinematic", "freeware"],
  },
  {
    href: "/demos/bass-ref",
    title: "Beneath a Steel Sky · Reference",
    text: "Two rooms of the original, with Foster, Joey, their conversations and their music, to compare the engine with a real adventure. In Spanish.",
    tags: ["reference", "freeware", "pixel art"],
  },
  {
    href: "/demos/observatory",
    title: "The Observatory in the Dark",
    text: "A small original adventure: inventory, combining things, conversations with choices and a gate that only opens for coffee. In Spanish.",
    tags: ["adventure", "puzzles", "conversations"],
  },
  {
    href: "/demos/night-forest",
    title: "Night Forest",
    text: "Eleven planes of parallax, a castle that shows up between the trees, a hand lantern, fireflies, haze and moonbeams.",
    tags: ["parallax", "light", "weather"],
  },
  {
    href: "/demos/city-cinematic",
    title: "Small City · 2.5D cinematic",
    text: "A car with two real headlights: columns and street lamps cover their light and cast it as shadow.",
    tags: ["cinematic", "shadows", "sprites"],
  },
] as const;

export default function Page() {
  return (
    <main className={styles.page} lang="en">
      <header className={styles.header}>
        <h1>Demos</h1>
        <p>What the engine does, to be played. All of them work on a phone too.</p>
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
      <p className={styles.back}><Link href="/docs">Documentation</Link> · <Link href="/lab">Labs</Link> · <Link href="/">Home</Link></p>
    </main>
  );
}
