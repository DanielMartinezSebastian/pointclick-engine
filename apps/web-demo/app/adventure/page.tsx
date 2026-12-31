"use client";

import { useCallback, useEffect, useState } from "react";

import { LocaleSwitcher, useI18n, useLocaleDetection } from "@pointclick-engine/engine-renderer-r3f";

import { editorAsked } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { createWebI18nAdapter } from "../lib/platform-web-i18n";
import { AdventureCredits } from "./AdventureCredits";
import { AdventureGame } from "./AdventureGame";
import styles from "./adventure.module.css";
import {
  ADVENTURE_LOCALE_KEY,
  ADVENTURE_LOCALES,
  clearAdventureProgress,
  hasAdventureSave,
  registerAdventureDictionaries,
} from "./adventureRuntime";

// Only once, when the module loads: synchronous and safe outside a component.
registerAdventureDictionaries();

// The same language mechanism as `/` (detection + storage), but with a key of its own.
const i18nPort = createWebI18nAdapter({ availableLocales: ADVENTURE_LOCALES, storageKey: ADVENTURE_LOCALE_KEY });
const I18N_CONFIG = { defaultLocale: "en", fallbackLocale: "en", availableLocales: ADVENTURE_LOCALES };

const DEBUG_ENABLED = process.env.NEXT_PUBLIC_ENABLE_DEBUG === "true";

function Intro({ onStart }: { onStart: () => void }) {
  const { t } = useI18n();
  // `localStorage` only exists on the client: it is read after mounting so as not to break hydration.
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads localStorage after mounting
    setSaved(hasAdventureSave());
  }, []);

  return (
    <main
      className={styles.intro}
      aria-label={t("adv.intro.aria")}
      style={{
        position: "fixed",
        inset: 0,
        display: "grid",
        justifyItems: "center",
        alignItems: "start",
        overflowY: "auto",
        // Title card: the top third of the image is free for the text; the gradient darkens it above so that it can be read, and lets the scene show
        // below.
        background:
          "linear-gradient(to bottom, rgb(4 8 20 / 88%) 0%, rgb(4 8 20 / 72%) 45%, rgb(4 8 20 / 25%) 100%), url(\"/assets/adventure/ui/title.jpg\") center / cover no-repeat, #070d1f",
        color: "#d9fbff",
        fontFamily: "var(--font-pixel), monospace",
        padding: "clamp(24px, 6vh, 64px) 24px 24px",
        textShadow: "0 2px 6px rgb(0 0 0 / 80%)",
      }}
    >
      <div className={styles.introContent} style={{ maxWidth: "720px", textAlign: "center" }}>
        <h1 style={{ fontSize: "clamp(34px, 6vw, 60px)", letterSpacing: "2px", margin: "0 0 24px", color: "#bff4ff" }}>
          {t("adv.title")}
        </h1>
        <p style={{ fontSize: "clamp(18px, 2.4vw, 24px)", lineHeight: 1.35, margin: "0 0 16px" }}>{t("adv.intro.1")}</p>
        <p style={{ fontSize: "clamp(16px, 2vw, 20px)", lineHeight: 1.35, margin: "0 0 28px", opacity: 0.8 }}>
          {t("adv.intro.2")}
        </p>
        <button
          type="button"
          onClick={onStart}
          style={{
            fontFamily: "inherit",
            fontSize: "26px",
            letterSpacing: "2px",
            padding: "10px 28px",
            color: "#04121c",
            background: "#8ce3ff",
            border: "3px solid #1a5270",
            borderRadius: "4px",
            cursor: "pointer",
          }}
        >
          {saved ? t("adv.intro.continue") : t("adv.intro.start")}
        </button>
        <div className={styles.introLanguages} style={{ marginTop: "24px", display: "flex", justifyContent: "center" }}>
          <LocaleSwitcher
            ariaLabel={t("adv.language")}
            renderOption={({ locale, isActive, onClick }) => (
              <button
                key={locale}
                type="button"
                onClick={onClick}
                aria-current={isActive ? "true" : undefined}
                aria-label={locale === "es" ? "Español" : "English"}
                style={{
                  fontSize: "26px",
                  padding: "3px 6px",
                  border: "2px solid",
                  borderColor: isActive ? "#8ce3ff" : "transparent",
                  borderRadius: "4px",
                  background: "transparent",
                  cursor: "pointer",
                  opacity: isActive ? 1 : 0.45,
                }}
              >
                {locale === "es" ? "🇪🇸" : "🇬🇧"}
              </button>
            )}
          />
        </div>
      </div>
    </main>
  );
}

export default function AdventurePage() {
  useLocaleDetection({ port: i18nPort, config: I18N_CONFIG });

  const [started, setStarted] = useState(false);
  // To edit it there is no title.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the URL after mounting
  useEffect(() => { if (editorAsked(window.location.search)) setStarted(true); }, []);
  const [showCredits, setShowCredits] = useState(false);
  // `?debug` (only with NEXT_PUBLIC_ENABLE_DEBUG=true) paints the volumes of hotspots and NPCs.
  const [debug, setDebug] = useState(false);
  useEffect(() => {
    if (!DEBUG_ENABLED) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the URL after mounting
    setDebug(new URLSearchParams(window.location.search).has("debug"));
  }, []);

  const handleCredits = useCallback(() => setShowCredits(true), []);
  const handleNewGame = useCallback(() => {
    clearAdventureProgress();
    window.location.reload();
  }, []);

  if (!started) return <Intro onStart={() => setStarted(true)} />;
  return (
    <>
      <AdventureGame debug={debug} onCredits={handleCredits} />
      {showCredits && <AdventureCredits onClose={() => setShowCredits(false)} onNewGame={handleNewGame} />}
    </>
  );
}
