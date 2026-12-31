// Title, game and menus.
import { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { MenuButton, MenuChoice, MenuLayer, MenuPanel, menuStyles, MenuToggle, SettingsPanel } from "@pointclick-engine/engine-ui";
import "@pointclick-engine/engine-ui/styles.css";
import { useFullscreen, useGameSettings, useGamepad } from "@pointclick-engine/engine-renderer-r3f";
import { editing } from "./editor";
import { Game, slots, type Saved } from "./Game";
import { settings } from "./settings";
import "./style.css";

const TEXT_SIZES = [{ id: "1", label: "Normal" }, { id: "1.5", label: "Large" }, { id: "2", label: "Huge" }];

function App() {
  const [session, setSession] = useState<{ key: number; start: Saved | null } | null>(/* To edit it, there is no title. */ editing ? { key: 0, start: null } : null), [menu, setMenu] = useState(false), [names, setNames] = useState(false);
  const saved = session ? null : slots.open("auto"), screen = useFullscreen();
  const play = (start: Saved | null) => { setMenu(false); setSession((s) => ({ key: (s?.key ?? 0) + 1, start })); };
  const { textScale } = useGameSettings(settings);
  // The Y button shows what can be touched, like H; Start is Escape.
  useGamepad({ onReveal: (on) => setNames(on && !menu) });
  const openMenu = useCallback(() => setMenu(true), []);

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
      {session && <Game key={session.key} start={session.start} paused={menu} names={names} textScale={textScale} onMenu={openMenu} />}
      {!session && (
        <MenuLayer label="My adventure" active={!menu} dim={false}>
          <MenuPanel title="My adventure">
            <div className={menuStyles.stack}>
              {saved && <MenuButton primary onClick={() => play(saved)}>Continue</MenuButton>}
              <MenuButton primary={!saved} onClick={() => play(null)}>New game</MenuButton>
              <MenuButton onClick={openMenu}>Settings</MenuButton>
            </div>
          </MenuPanel>
        </MenuLayer>
      )}
      {menu && (
        <MenuLayer label="Menu" active onBack={() => setMenu(false)}>
          <SettingsPanel settings={settings} title={session ? "Paused" : undefined} show={["voices", "effects"]} onBack={() => setMenu(false)}>
            <MenuChoice label="Text size" options={TEXT_SIZES} value={String(textScale)} onChange={(size) => settings.set({ textScale: Number(size) })} />
            {screen.can && <MenuToggle label="Full screen" value={screen.on} onChange={() => void screen.toggle()} />}
            {session && <div className={menuStyles.stack}><MenuButton onClick={() => { setMenu(false); setSession(null); }}>Quit to title</MenuButton></div>}
          </SettingsPanel>
        </MenuLayer>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
