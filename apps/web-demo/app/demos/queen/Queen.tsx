"use client";
// *Flight of the Amazon Queen*: portada, partida y menús.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { MenuButton, MenuChoice, MenuConfirm, MenuLayer, MenuPanel, MenuSelect, MenuSlider, menuStyles, MenuToggle, SlotsPanel, type MenuQuestion } from "../../components/game-menu/GameMenu";
import { MonitorPreview, MonitorScene } from "../../components/monitor/MonitorScene";
import { frameChoices, frameOf, monitorStyle, useMonitor } from "../../components/monitor/monitors";
import { createSaveSlots, type SavedGame } from "@pointclick-engine/engine-core";
import { webStorage } from "@pointclick-engine/engine-renderer-r3f";
import { placeName } from "../../../demo-content/queen/places";
import { SAVE_FORMAT, type Saved } from "../../../demo-content/queen/director";
import { loadWords, type Words } from "../../../demo-content/queen/words";
import { GameScreen, type GameHandle } from "./GameScreen";
import { Journal, PAGES, PER_PAGE, type Entry } from "./Journal";
import { ScreenSettings } from "../../components/screen-effect/ScreenEffect";
import { screenChoice } from "../../components/screen-effect/screens";
import { QueenCursor } from "./QueenCursor";
import { TitleScene } from "./TitleScene";
import { toggleFullscreen, useFullscreen } from "./fullscreen";
import { chooseLang, currentLang, onLang } from "./language";
import { onPreferences, prefer, preferences, serverPreferences, useFill } from "./preferences";
import { audio, rememberVolumes, voices } from "./sound";
import { LANGS, strings, type Lang } from "./strings";
import own from "./queen.module.css";

type Game = SavedGame<Saved>;
/** Una automática, que se guarda sola, y las cien anotaciones del diario; las seis primeras son las ranuras del menú. */
const slots = createSaveSlots(webStorage, { gameId: "pointclick-queen:v1", count: PAGES * PER_PAGE, format: SAVE_FORMAT }), SLOTS = 6;
/** Las del menú: seis, y las que hagan falta para llegar a la última que se escribió en el diario. */
const listed = () => { const all = slots.list(); return all.slice(0, Math.max(SLOTS, all.findLastIndex(({ status }) => status !== "empty") + 1)); };
type Menu = "journal" | "slots" | "settings" | "about";
interface Session { key: number; start: Saved | null; intro: boolean }

export default function Queen() {
  const lang = useSyncExternalStore<Lang>(onLang, currentLang, () => "es"), t = strings[lang];
  const [session, setSession] = useState<Session | null>(null), [menu, setMenu] = useState<Menu[]>([]), [question, setQuestion] = useState<MenuQuestion | null>(null), [ended, setEnded] = useState(false);
  const [auto, setAuto] = useState<Game | null>(null), [list, setList] = useState(listed);
  const [fill, setFill] = useFill(), { frame, bare, subtitles, textSpeed, screen: shown, tint, strength } = useSyncExternalStore(onPreferences, preferences, serverPreferences), look = screenChoice({ screen: shown, tint, strength }), [entries, setEntries] = useState<(Entry | null)[]>([]);
  const [spanish, setSpanish] = useState<Words | null>(null);
  useEffect(() => { if (lang === "es") void loadWords().then(setSpanish, () => undefined); }, [lang]);
  const screen = useFullscreen(), chosen = useMonitor(frameOf(frame)), monitor = session && !fill && !bare ? chosen : null, frames = frameChoices(lang, "queen", frameOf(frame));
  const game = useRef<GameHandle | null>(null), played = useRef(0), since = useRef(0);
  const volumes = useSyncExternalStore((l) => audio.subscribe(l), audio.getState, audio.getState);
  useEffect(() => { rememberVolumes(); queueMicrotask(() => { setAuto(slots.open("auto")); setList(listed()); }); }, []);

  const begin = (start: Game | null, intro = false) => { voices.unlock(); played.current = start?.info.playedMs ?? 0; since.current = performance.now(); setMenu([]); setQuestion(null); setEnded(false); setSession((s) => ({ key: (s?.key ?? 0) + 1, start: start?.snapshot ?? null, intro })); };
  const newGame = () => {
    const actions = [{ label: t.withIntro, primary: true, run: () => begin(null, true) }, { label: t.straight, run: () => begin(null) }];
    setQuestion({ title: t.newGame, text: auto ? t.lose : t.english, actions });
  };
  const current = useCallback((name = ""): Game | null => {
    const now = game.current?.director;
    if (!now || now.busy()) return null;
    return { snapshot: now.save(), info: { name, sceneId: placeName(now.world.room()), savedAt: Date.now(), playedMs: played.current + (performance.now() - since.current) } };
  }, []);
  const settled = useCallback(() => { const now = current(); if (now) { slots.save("auto", now.snapshot, now.info); setAuto(now); } }, [current]);
  const open = useCallback(() => { game.current?.runtime.pause(); setMenu(["settings"]); }, []);
  const openJournal = useCallback(() => {
    game.current?.runtime.pause();
    setEntries(slots.list().map((slot) => (slot.status === "empty" ? null : slot.status === "saved" ? { text: slot.info.name || t.slots.place(slot.info.sceneId), readable: true } : { text: t.slots[slot.status], readable: false })));
    setMenu(["journal"]);
  }, [t]);
  const ready = useCallback((handle: GameHandle | null) => { game.current = handle; }, []);
  const back = () => { setMenu((m) => { const next = m.slice(0, -1); if (!next.length) game.current?.runtime.resume(); return next; }); };
  const quit = () => { setMenu([]); setQuestion(null); setSession(null); };
  const push = (next: Menu) => { setList(listed()); setMenu((m) => [...m, next]); };
  const top = menu.at(-1), texts = useMemo(() => t.slots, [t]);
  const layer = (name: Menu | "title", children: React.ReactNode, label: string) => <MenuLayer key={name} label={label} active={(name === "title" ? !top : top === name) && !question} onBack={name === "title" ? undefined : back} dim={name !== "title"}>{children}</MenuLayer>;
  return (
    <main className={own.page} data-fill={fill || undefined} data-bare={bare || undefined} data-monitor={monitor ? "" : undefined} style={monitor ? monitorStyle(monitor) : undefined}>
      {monitor && <MonitorScene monitor={monitor} />}
      {session && <GameScreen key={session.key} start={session.start} intro={session.intro} t={t} words={lang === "es" ? spanish : null} onReady={ready} onSettled={settled} onMenu={open} onJournal={openJournal} onEnd={() => setEnded(true)} paused={menu.length > 0 || question !== null} />}
      {!session && top === "settings" && <MonitorPreview frame={frameOf(frame)} picture="/assets/lab/monitors/queen.webp" />}
      {!session && layer("title", (
        <div className={own.title}>
          <TitleScene />
          <div className={own.front}>
            <h1><span>Flight of the Amazon Queen</span></h1>
            <p>{t.tagline}</p>
            <div className={menuStyles.stack}>
              {auto && <MenuButton primary detail={`${t.slots.place(auto.info.sceneId)} · ${t.slots.duration(auto.info.playedMs)}`} data-testid="queen-continue" onClick={() => begin(auto)}>{t.continue}</MenuButton>}
              <MenuButton primary={!auto} data-testid="queen-new" onClick={newGame}>{t.newGame}</MenuButton>
              <MenuButton onClick={() => push("slots")}>{t.load}</MenuButton>
              <MenuButton onClick={() => push("settings")}>{t.settings}</MenuButton>
              <MenuButton onClick={() => push("about")}>{t.about}</MenuButton>
            </div>
          </div>
          <footer>© John Passfield &amp; Steven Stamatiadis. {t.modified} <a href="/demos">{t.exit}</a></footer>
        </div>
      ), "Flight of the Amazon Queen")}
      {menu.includes("journal") && layer("journal", <Journal entries={entries} suggestion={auto ? t.slots.place(auto.info.sceneId) : ""} t={t} words={lang === "es" ? spanish : null} onClose={back} onGiveUp={quit}
        onWrite={(index, name) => { const now = current(name); return now !== null && slots.save(index, now.snapshot, now.info).ok; }} onRead={(index) => { const found = slots.open(index); if (found) begin(found); }} />, t.journal)}
      {menu.includes("slots") && layer("slots", <SlotsPanel slots={list} mode="load" canSave suggestion="" onSave={() => undefined} onLoad={(index) => { const found = slots.open(index); if (found) begin(found); }} onBack={back} texts={texts} />, t.slots.title)}
      {menu.includes("settings") && layer("settings", (
        <MenuPanel title={t.settings} size="medium" onClose={back} closeLabel={t.back}>
          <MenuChoice label={t.language} options={LANGS} value={lang} onChange={chooseLang} />
          {screen.can && <MenuToggle label={t.full} value={screen.on} onChange={() => void toggleFullscreen()} />}
          <div className={own.viewChoice}><MenuChoice label={t.view} options={[{ id: "original", label: t.original }, { id: "fill", label: t.fill }]} value={fill ? "fill" : "original"} onChange={(id) => setFill(id === "fill")} /></div>
          <div className={own.mouseOnly}>
            <MenuSelect reveals label={frames.label} options={frames.options} value={frameOf(frame)} onChange={(id) => prefer({ frame: id, ...(id === "simple" ? {} : { fill: false, bare: false }) })} />
            <MenuToggle label={t.bare} value={bare} onChange={(on) => prefer({ bare: on })} />
          </div>
          <ScreenSettings lang={lang} choice={look} sample="/assets/lab/monitors/queen.webp" onChange={prefer} />
          <MenuSlider label={t.voice} value={volumes.voiceMuted ? 0 : volumes.voiceVolume ?? 1} onChange={(v) => { audio.setVoiceMuted(false); audio.setVoiceVolume(v); }} />
          {/* Durante la partida, lo demás está en el diario. */}
          {!session && <MenuSlider label={t.music} value={volumes.musicMuted ? 0 : volumes.musicVolume} onChange={(v) => { audio.setMusicMuted(false); audio.setMusicVolume(v); }} />}
          <MenuSlider label={t.sound} value={volumes.sfxMuted ? 0 : volumes.sfxVolume} onChange={(v) => { audio.setSfxMuted(false); audio.setSfxVolume(v); }} />
          <MenuToggle label={t.muted} value={volumes.masterMuted} onChange={(v) => audio.setMasterMuted(v)} />
          {!session && <MenuToggle label={t.subtitles} value={subtitles} onChange={(on) => prefer({ subtitles: on })} />}
          {!session && <MenuSlider label={t.textSpeed} value={textSpeed} onChange={(v) => prefer({ textSpeed: v })} />}
        </MenuPanel>
      ), t.settings)}
      {menu.includes("about") && layer("about", (
        <MenuPanel title={t.about} size="medium" onClose={back} closeLabel={t.back}>
          <h3 className={own.aboutTitle}>{t.original95}</h3>
          <p className={own.about}>{t.aboutText}</p>
          <p className={own.about}><a href="/assets/demos/queen/readme.txt" target="_blank" rel="noreferrer">{t.licence}</a></p>
          <h3 className={own.aboutTitle}>{t.port}</h3>
          <p className={own.about}>{t.portText} {t.modified} {t.english}</p>
          <p className={own.about}><a href="https://github.com/DanielMartinezSebastian/pointclick-engine" target="_blank" rel="noreferrer">{t.engine}</a></p>
        </MenuPanel>
      ), t.about)}
      {ended && <MenuLayer label={t.end} active><MenuPanel title={t.end}><p className={own.about}>{t.endText}</p><MenuButton primary onClick={quit}>{t.quit}</MenuButton></MenuPanel></MenuLayer>}
      {question && <MenuLayer label={question.title} active onBack={() => setQuestion(null)}><MenuConfirm question={question} cancelLabel={t.back} onCancel={() => setQuestion(null)} /></MenuLayer>}
      <QueenCursor />
    </main>
  );
}
