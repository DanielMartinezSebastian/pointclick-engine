"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { createGameSettings } from "@pointclick-engine/engine-core";
import { editorAsked } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { useFullscreen, useGamepad, useGameSettings, webLanguages, webStorage } from "@pointclick-engine/engine-renderer-r3f";
import { MenuButton, MenuChoice, MenuLayer, MenuPanel, menuStyles, MenuToggle } from "@pointclick-engine/engine-ui";
import "@pointclick-engine/engine-ui/styles.css";
import { TEXTS } from "../../../demo-content/out-of-signal/texts";
import type { Interference, Saved } from "./Game";
import styles from "./outOfSignal.module.css";
import menuTheme from "./signalTheme.module.css";

const Game = dynamic(() => import("./Game"), { ssr: false });
const t = (key: string) => TEXTS[key] ?? key, loadSlots = () => import("./Game").then(({ slots }) => slots.open("auto"));
const settings = createGameSettings(webStorage, { key: "out-of-signal:settings", languages: [{ id: "es", label: "Español" }], preferred: webLanguages, defaults: { textScale: 1, interference: "full" as string, director: true } });
const SIZES = [["1", "ui.normal"], ["1.3", "ui.large"], ["1.7", "ui.huge"]] as const, MUCH = ["full", "soft", "none"] as const;
const QUIET = "(prefers-reduced-motion: reduce)", watchQuiet = (tell: () => void) => { const query = matchMedia(QUIET); query.addEventListener("change", tell); return () => query.removeEventListener("change", tell); };

export default function OutOfSignal() {
  const [session, setSession] = useState<{ key: number; start: Saved | null } | null>(null), [saved, setSaved] = useState<Saved | null>(null), [menu, setMenu] = useState(false), [names, setNames] = useState(false), [card, setCard] = useState(0), screen = useFullscreen();
  const { textScale, interference, director } = useGameSettings(settings), still = useSyncExternalStore(watchQuiet, () => matchMedia(QUIET).matches, () => false);
  const play = (start: Saved | null) => { setMenu(false); setCard(0); setSession((s) => ({ key: (s?.key ?? 0) + 1, start })); }, openMenu = useCallback(() => setMenu(true), []), end = useCallback(() => { setSession(null); setCard(1); }, []);
  useGamepad({ onReveal: (on) => setNames(on && !menu) });
  useEffect(() => { if (!session && !card) void loadSlots().then(setSaved); }, [session, card]);
  // To edit it, there is no title.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- only the browser knows its address
  useEffect(() => { if (editorAsked(location.search)) setSession({ key: 0, start: null }); }, []);
  // The two cards of the end go by on their own.
  useEffect(() => { if (card !== 1 && card !== 2) return; const next = setTimeout(() => setCard(card + 1), 4200); return () => clearTimeout(next); }, [card]);
  useEffect(() => {
    if (!session || menu) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(true); else if (e.key.toLowerCase() === "h") setNames(e.type === "keydown"); };
    window.addEventListener("keydown", onKey); window.addEventListener("keyup", onKey); return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("keyup", onKey); };
  }, [session, menu]);

  return <main className={`pce-theme ${styles.page} ${menuTheme.theme}`}>
    {session && <Game key={session.key} start={session.start} paused={menu} names={names && !menu} onNames={() => setNames((on) => !on)} textScale={textScale} interference={interference as Interference} director={director} still={still} onMenu={openMenu} onEnd={end} />}
    {!session && !card && <MenuLayer label={t("ui.title")} active={!menu} dim={false} className={styles.cover}>
      <div className={styles.title}><h1>{t("ui.title")}<span className={styles.titleEcho} aria-hidden="true">{t("ui.title")}</span></h1>
        <div className={menuStyles.stack}>{saved && <MenuButton primary onClick={() => play(saved)}>{t("ui.continue")}</MenuButton>}<MenuButton primary={!saved} onClick={() => play(null)}>{t("ui.new")}</MenuButton><MenuButton onClick={openMenu}>{t("ui.settings")}</MenuButton></div>
        <p>{t("ui.hint")}</p></div>
    </MenuLayer>}
    {card > 0 && <div className={styles.end} role="status" onClick={() => card < 3 && setCard(card + 1)}>{card < 3 ? <p key={card}>{t(`end.${card}`)}</p> : <><h1>{t("ui.title")}</h1><p className={styles.credits}>{t("ui.credits")}</p><MenuButton primary onClick={() => setCard(0)}>{t("ui.end")}</MenuButton></>}</div>}
    {menu && <MenuLayer label={t("ui.menu")} active onBack={() => setMenu(false)}>
      <MenuPanel title={session ? t("ui.paused") : t("ui.settings")} size="medium" onClose={() => setMenu(false)} closeLabel={t("ui.back")} footer={<><span /><MenuButton primary onClick={() => setMenu(false)}>{t("ui.back")}</MenuButton></>}>
        <MenuChoice label={t("ui.glitch")} options={MUCH.map((id) => ({ id, label: t(`ui.glitch.${id}`) }))} value={interference as Interference} onChange={(much) => settings.set({ interference: much })} />
        <MenuChoice label={t("ui.text-size")} options={SIZES.map(([id, key]) => ({ id, label: t(key) }))} value={String(textScale)} onChange={(size) => settings.set({ textScale: Number(size) })} />
        <MenuToggle label={t("ui.director")} value={director} onChange={(on) => settings.set({ director: on })} />
        {screen.can && <MenuToggle label={t("ui.full-screen")} value={screen.on} onChange={() => void screen.toggle()} />}
        {session && <div className={menuStyles.stack}><MenuButton onClick={() => { setMenu(false); setSession(null); }}>{t("ui.quit")}</MenuButton></div>}
      </MenuPanel>
    </MenuLayer>}
  </main>;
}
