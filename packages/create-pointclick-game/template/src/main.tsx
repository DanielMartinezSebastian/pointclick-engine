// Title, game and menus.
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import { MenuButton, MenuLayer, MenuPanel, MenuSlider, menuStyles, MenuToggle } from "@pointclick-engine/engine-ui";
import "@pointclick-engine/engine-ui/styles.css";
import { useFullscreen } from "@pointclick-engine/engine-renderer-r3f";
import { Game, slots, type Saved } from "./Game";
import { settings } from "./sound";
import "./style.css";

const { volumes } = settings;

function App() {
  const [session, setSession] = useState<{ key: number; start: Saved | null } | null>(null), [menu, setMenu] = useState(false), [names, setNames] = useState(false);
  const saved = session ? null : slots.open("auto"), screen = useFullscreen(), sound = useSyncExternalStore((l) => volumes.subscribe(l), volumes.getState);
  const play = (start: Saved | null) => { setMenu(false); setSession((s) => ({ key: (s?.key ?? 0) + 1, start })); };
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
    <main className="pce-theme">
      {session && <Game key={session.key} start={session.start} paused={menu} names={names} onMenu={openMenu} />}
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
          <MenuPanel title={session ? "Paused" : "Settings"} onClose={() => setMenu(false)} closeLabel="Back">
            <MenuSlider label="Voices" value={sound.voiceVolume ?? 1} onChange={volumes.setVoiceVolume} />
            <MenuSlider label="Sound" value={sound.sfxVolume} onChange={volumes.setSfxVolume} />
            <MenuToggle label="Mute" value={sound.masterMuted} onChange={volumes.setMasterMuted} />
            {screen.can && <MenuToggle label="Full screen" value={screen.on} onChange={() => void screen.toggle()} />}
            <div className={menuStyles.stack}>
              <MenuButton primary onClick={() => setMenu(false)}>{session ? "Resume" : "Back"}</MenuButton>
              {session && <MenuButton onClick={() => { setMenu(false); setSession(null); }}>Quit to title</MenuButton>}
            </div>
          </MenuPanel>
        </MenuLayer>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
