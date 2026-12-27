"use client";
// *Flight of the Amazon Queen*: portada, partida y menús.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { MenuButton, MenuChoice, MenuConfirm, MenuLayer, MenuPanel, MenuSlider, menuStyles, MenuToggle, SlotsPanel, slotNumber, type MenuQuestion } from "../../components/game-menu/GameMenu";
import { placeName } from "../../../demo-content/queen/places";
import type { Saved } from "../../../demo-content/queen/director";
import { loadWords, type Words } from "../../../demo-content/queen/words";
import { GameScreen, type GameHandle } from "./GameScreen";
import { Journal, type Entry } from "./Journal";
import { QueenCursor } from "./QueenCursor";
import { chooseLang, currentLang, onLang } from "./language";
import { onPreferences, prefer, preferences, serverPreferences } from "./preferences";
import { audio, rememberVolumes, voices } from "./sound";
import { autosave, slots, type Game } from "./saves";
import { LANGS, strings, type Lang } from "./strings";
import own from "./queen.module.css";

type Menu = "journal" | "pause" | "slots" | "settings" | "about";
interface Session { key: number; start: Saved | null; intro: boolean }

export default function Queen() {
  const lang = useSyncExternalStore<Lang>(onLang, currentLang, () => "es"), t = strings[lang];
  const [session, setSession] = useState<Session | null>(null), [menu, setMenu] = useState<Menu[]>([]), [question, setQuestion] = useState<MenuQuestion | null>(null), [ended, setEnded] = useState(false);
  const [auto, setAuto] = useState<Game | null>(null), [mode, setMode] = useState<"save" | "load">("save"), [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null), [list, setList] = useState(() => slots.list());
  const { fill, bare, subtitles, textSpeed } = useSyncExternalStore(onPreferences, preferences, serverPreferences), [entries, setEntries] = useState<(Entry | null)[]>([]);
  const [spanish, setSpanish] = useState<Words | null>(null);
  useEffect(() => { if (lang === "es") void loadWords().then(setSpanish, () => undefined); }, [lang]);
  const game = useRef<GameHandle | null>(null), played = useRef(0), since = useRef(0);
  const volumes = useSyncExternalStore((l) => audio.subscribe(l), audio.getState, audio.getState);
  useEffect(() => { rememberVolumes(); queueMicrotask(() => { setAuto(autosave.load()); setList(slots.list()); }); }, []);

  const begin = (start: Game | null, intro = false) => { voices.unlock(); played.current = start?.playedMs ?? 0; since.current = performance.now(); setMenu([]); setQuestion(null); setEnded(false); setSession((s) => ({ key: (s?.key ?? 0) + 1, start: start?.saved ?? null, intro })); };
  const newGame = () => {
    const actions = [{ label: t.withIntro, primary: true, run: () => begin(null, true) }, { label: t.straight, run: () => begin(null) }];
    setQuestion({ title: t.newGame, text: auto ? t.lose : t.english, actions });
  };
  const current = useCallback((name = ""): Game | null => {
    const now = game.current?.director;
    if (!now || now.busy()) return null;
    return { version: 1, saved: now.save(), name, place: placeName(now.world.room()), savedAt: Date.now(), playedMs: played.current + (performance.now() - since.current) };
  }, []);
  const settled = useCallback(() => { const now = current(); if (now) { autosave.save(now); setAuto(now); } }, [current]);
  const open = useCallback(() => { game.current?.runtime.pause(); setMenu(["pause"]); }, []);
  const openJournal = useCallback(() => {
    game.current?.runtime.pause();
    setEntries(slots.all().map((slot) => (slot.status === "empty" ? null : slot.status === "saved" ? { text: slot.info.name || t.slots.place(slot.info.sceneId), readable: true } : { text: t.slots[slot.status], readable: false })));
    setMenu(["journal"]);
  }, [t]);
  const ready = useCallback((handle: GameHandle | null) => { game.current = handle; }, []);
  const back = () => { setMessage(null); setMenu((m) => { const next = m.slice(0, -1); if (!next.length) game.current?.runtime.resume(); return next; }); };
  const quit = () => { setMenu([]); setQuestion(null); setSession(null); };
  const push = (next: Menu) => { setMessage(null); setList(slots.list()); if (next === "slots") setMode(session ? "save" : "load"); setMenu((m) => [...m, next]); };
  const save = (index: number, name: string) => {
    const store = () => { const now = current(name), ok = now !== null && slots.save(index, now); setQuestion(null); setList(slots.list()); setMessage(ok ? { text: t.done } : { text: now ? t.failed : t.busy, error: true }); };
    if (list[index]!.status === "empty") store(); else setQuestion({ title: t.overwrite, text: t.slots.slot(slotNumber(index)), actions: [{ label: t.yes, danger: true, run: store }] });
  };

  const top = menu.at(-1), texts = useMemo(() => t.slots, [t]);
  const layer = (name: Menu | "title", children: React.ReactNode, label: string) => <MenuLayer key={name} label={label} active={(name === "title" ? !top : top === name) && !question} onBack={name === "title" ? undefined : back} dim={name !== "title"}>{children}</MenuLayer>;
  return (
    <main className={own.page} data-fill={fill || undefined} data-bare={bare || undefined}>
      {session && <GameScreen key={session.key} start={session.start} intro={session.intro} t={t} words={lang === "es" ? spanish : null} onReady={ready} onSettled={settled} onMenu={open} onJournal={openJournal} onEnd={() => setEnded(true)} paused={menu.length > 0 || question !== null} />}
      {!session && layer("title", (
        <div className={own.title}>
          <h1><span>Flight of the Amazon Queen</span></h1>
          <p>{t.tagline}</p>
          <div className={menuStyles.stack}>
            {auto && <MenuButton primary detail={`${t.slots.place(auto.place)} · ${t.slots.duration(auto.playedMs)}`} data-testid="queen-continue" onClick={() => begin(auto)}>{t.continue}</MenuButton>}
            <MenuButton primary={!auto} data-testid="queen-new" onClick={newGame}>{t.newGame}</MenuButton>
            <MenuButton onClick={() => push("slots")}>{t.load}</MenuButton>
            <MenuButton onClick={() => push("settings")}>{t.settings}</MenuButton>
            <MenuButton onClick={() => push("about")}>{t.about}</MenuButton>
          </div>
          <footer>© John Passfield &amp; Steven Stamatiadis. {t.modified} <a href="/demos">{t.exit}</a></footer>
        </div>
      ), "Flight of the Amazon Queen")}
      {menu.includes("journal") && layer("journal", <Journal entries={entries} suggestion={auto ? t.slots.place(auto.place) : ""} t={t} words={lang === "es" ? spanish : null} onClose={back} onGiveUp={quit}
        onWrite={(index, name) => { const now = current(name); return now !== null && slots.save(index, now); }} onRead={(index) => { const found = slots.load(index); if (found) begin(found); }} />, t.journal)}
      {menu.includes("pause") && layer("pause", (
        <MenuPanel title={t.paused} onClose={back} closeLabel={t.resume}>
          <div className={menuStyles.stack}>
            <MenuButton primary onClick={back}>{t.resume}</MenuButton>
            <MenuButton onClick={() => push("slots")}>{t.save} / {t.load}</MenuButton>
            <MenuButton onClick={() => push("settings")}>{t.settings}</MenuButton>
            <MenuButton onClick={() => push("about")}>{t.about}</MenuButton>
            <MenuButton onClick={() => setQuestion({ title: t.leave, text: t.kept, actions: [{ label: t.quit, primary: true, run: quit }] })}>{t.quit}</MenuButton>
          </div>
        </MenuPanel>
      ), t.paused)}
      {menu.includes("slots") && layer("slots", <SlotsPanel slots={list} mode={mode} onMode={session ? (m) => { setMessage(null); setMode(m); } : undefined} canSave={session && game.current?.director.busy() ? t.busy : true} // eslint-disable-line react-hooks/refs
        suggestion={auto ? t.slots.place(auto.place) : ""} message={message} onSave={save} onLoad={(index) => { const found = slots.load(index); if (found) begin(found); }} onBack={back} texts={texts} />, t.slots.title)}
      {menu.includes("settings") && layer("settings", (
        <MenuPanel title={t.settings} size="medium" onClose={back} closeLabel={t.back}>
          <MenuChoice label={t.language} options={LANGS} value={lang} onChange={chooseLang} />
          <MenuChoice label={t.view} options={[{ id: "original", label: t.original }, { id: "fill", label: t.fill }]} value={fill ? "fill" : "original"} onChange={(id) => prefer({ fill: id === "fill" })} />
          <div className={own.mouseOnly}><MenuToggle label={t.bare} value={bare} onChange={(on) => prefer({ bare: on })} /></div>
          <MenuSlider label={t.voice} value={volumes.voiceMuted ? 0 : volumes.voiceVolume ?? 1} onChange={(v) => { audio.setVoiceMuted(false); audio.setVoiceVolume(v); }} />
          <MenuSlider label={t.music} value={volumes.musicMuted ? 0 : volumes.musicVolume} onChange={(v) => { audio.setMusicMuted(false); audio.setMusicVolume(v); }} />
          <MenuSlider label={t.sound} value={volumes.sfxMuted ? 0 : volumes.sfxVolume} onChange={(v) => { audio.setSfxMuted(false); audio.setSfxVolume(v); }} />
          <MenuToggle label={t.muted} value={volumes.masterMuted} onChange={(v) => audio.setMasterMuted(v)} />
          <MenuToggle label={t.subtitles} value={subtitles} onChange={(on) => prefer({ subtitles: on })} />
          <MenuSlider label={t.textSpeed} value={textSpeed} onChange={(v) => prefer({ textSpeed: v })} />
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
