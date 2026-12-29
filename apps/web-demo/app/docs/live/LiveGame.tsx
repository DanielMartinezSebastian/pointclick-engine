"use client";
// The game of the front page. Nothing is loaded until somebody presses Play.
import dynamic from "next/dynamic";
import { useState } from "react";
import styles from "./live.module.css";

const Duck = dynamic(() => import("./Duck"), { ssr: false, loading: () => <p className={styles.wait}>Waking up the duck…</p> });

export function LiveGame() {
  const [playing, setPlaying] = useState(0);
  return (
    <section className={styles.live} aria-label="A game you can play here">
      <div className={styles.screen}>
        {playing ? <Duck key={playing} /> : (
          <button type="button" className={styles.start} onClick={() => setPlaying(1)}>
            <strong>The Rubber Duck Incident</strong>
            <span>Play it here. It takes a minute.</span>
          </button>
        )}
      </div>
      <p className={styles.note}>
        {playing ? <>Click things. To use the duck, click it below and then click something. <button type="button" onClick={() => setPlaying(playing + 1)}>Start again</button></> : "A real game, on the real engine, in seventy lines of data."}
      </p>
    </section>
  );
}
