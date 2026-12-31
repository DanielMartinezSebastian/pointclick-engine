// Title, game and menus.
import { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { MenuButton, MenuChoice, MenuLayer, MenuPanel, menuStyles, MenuToggle, SettingsPanel } from "@pointclick-engine/engine-ui";
import "@pointclick-engine/engine-ui/styles.css";
import { useFullscreen, useGameSettings, useGamepad } from "@pointclick-engine/engine-renderer-r3f";
import { editing } from "./editor";
import { Game, slots, type Saved } from "./Game";
import { ART } from "./game/content";
import { text } from "./game/texts";
import { settings } from "./settings";
import "./style.css";

const TEXT_SIZES = [["1", "ui.normal"], ["1.5", "ui.large"], ["2", "ui.huge"]] as const;

function App() {
  const [session, setSession] = useState<{ key: number; start: Saved | null } | null>(/* To edit it, there is no title. */ editing ? { key: 0, start: null } : null), [menu, setMenu] = useState(false), [ended, setEnded] = useState(false), [names, setNames] = useState(false);
  const saved = session ? null : slots.open("auto"), screen = useFullscreen();
  const play = (start: Saved | null) => { setMenu(false); setSession((s) => ({ key: (s?.key ?? 0) + 1, start })); };
  const { textScale, language, eightVerbs } = useGameSettings(settings), t = (key: string) => text(key, language);
  // The Y button shows what can be touched, like H; Start is Escape.
  useGamepad({ onReveal: (on) => setNames(on && !menu) });
  const openMenu = useCallback(() => setMenu(true), []), end = useCallback(() => { setSession(null); setEnded(true); }, []);
  useEffect(() => { document.documentElement.lang = language; }, [language]);

  useEffect(() => {
    if (!session || menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(true);
      // What can I touch here? Hold H.
      else if (e.key.toLowerCase() === "h") setNames(e.type === "keydown");
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("keyup", onKey); setNames(false); };
  }, [session, menu]);

  return (
    <main className="pce-theme" data-editing={editing || undefined}>
      {session && <Game key={session.key} start={session.start} paused={menu} names={names} textScale={textScale} language={language} eightVerbs={eightVerbs} onMenu={openMenu} onEnd={end} />}
      {!session && <img className="cover" src={`${ART}title.webp`} alt="" />}
      {!session && ended && (
        <MenuLayer label={t("ui.end")} active onBack={() => setEnded(false)} dim={false}>
          <MenuPanel title={t("ui.end")}>
            <p className="end">{t("ui.end.text")}</p>
            <div className={menuStyles.stack}><MenuButton primary onClick={() => setEnded(false)}>OK</MenuButton></div>
          </MenuPanel>
        </MenuLayer>
      )}
      {!session && !ended && (
        <MenuLayer label={t("ui.title")} active={!menu} dim={false}>
          <MenuPanel title={t("ui.title")}>
            <div className={menuStyles.stack}>
              {saved && <MenuButton primary onClick={() => play(saved)}>{t("ui.continue")}</MenuButton>}
              <MenuButton primary={!saved} onClick={() => play(null)}>{t("ui.new")}</MenuButton>
              <MenuButton onClick={openMenu}>{t("ui.settings")}</MenuButton>
            </div>
          </MenuPanel>
        </MenuLayer>
      )}
      {menu && (
        <MenuLayer label={t("ui.menu")} active onBack={() => setMenu(false)}>
          <SettingsPanel settings={settings} title={session ? t("ui.paused") : undefined} show={["voices", "effects"]} onBack={() => setMenu(false)}>
            <MenuChoice label={t("ui.text-size")} options={TEXT_SIZES.map(([id, key]) => ({ id, label: t(key) }))} value={String(textScale)} onChange={(size) => settings.set({ textScale: Number(size) })} />
            {/* A game keeps the ones it started with, so this is only in the title. */}
            {!session && <MenuChoice label={t("ui.controls")} options={[{ id: "menu", label: t("ui.controls.menu") }, { id: "bar", label: t("ui.controls.bar") }]} value={eightVerbs ? "bar" : "menu"} onChange={(id) => settings.set({ eightVerbs: id === "bar" })} />}
            {screen.can && <MenuToggle label={t("ui.full-screen")} value={screen.on} onChange={() => void screen.toggle()} />}
            {session && <div className={menuStyles.stack}><MenuButton onClick={() => { setMenu(false); setSession(null); }}>{t("ui.quit")}</MenuButton></div>}
          </SettingsPanel>
        </MenuLayer>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
