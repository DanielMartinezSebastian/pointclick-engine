"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Jersey_15 } from "next/font/google";
import {
  act,
  captureSnapshot,
  createSaveSlots,
  getInputLockState,
  getInventoryState,
  getSceneState,
  useWorldStateStore,
  type CutsceneSequence,
  type GameRuntime,
  type GameSnapshot,
  type SaveSlot,
} from "@pointclick-engine/engine-core";
import { cutsceneAssets, SAVE_STORAGE_KEY, toRuntimeScene } from "@pointclick-engine/engine-core/advanced";
import { captureGameImage, CutscenePlayer, loadImagePacks, preloadAudio, preloadImages, preloadScene } from "@pointclick-engine/engine-renderer-r3f";
import { OPENING_DEATH } from "../../../demo-content/bass-opening";
import intro from "../../../demo-content/bass-opening/intro.json";
import introLines from "../../../demo-content/bass-opening/intro-lines.json";
import { OPENING_CHARACTERS, OPENING_PLAYER_CHARACTERS } from "../../../demo-content/bass-opening/visuals";
import { BASS_FULL_CONTENT, BASS_FULL_RULES, BASS_FULL_START } from "../../../demo-content/bass-full";
import { bassAhead } from "../../../demo-content/bass-full/ahead";
import { installBassAlarm } from "../../../demo-content/bass-full/alarm";
import { installBassWorkshop } from "../../../demo-content/bass-full/cycle";
import { bassAt, bassItems, bassRooms, pixelOf, roomNumber } from "../../../demo-content/bass-full/debug";
import { installBassFurnace } from "../../../demo-content/bass-full/furnace";
import { installBassMachine } from "../../../demo-content/bass-full/machine";
import { FURNACE_PLAYER_CHARACTERS, MACHINE_CHARACTERS } from "../../../demo-content/bass-full/machineVisuals";
import { originalCredits, placeOf } from "../../../demo-content/bass-full/places";
import { lincTerminal } from "../../../demo-content/bass-full/sky/terminal";
import { watchSaving } from "../../../demo-content/bass-full/saving";
import { installSkies, SKY_CHARACTERS, SKY_COLORS, SKY_PLAYER_SETS } from "../../../demo-content/bass-full/sky";
import { musicUrl } from "../../../demo-content/bass-full/sky/load";
import { SKY_SAVE } from "../../../demo-content/bass-full/sky/runtime";
import { WORKSHOP_JOBSWORTH, WORKSHOP_PLAYER_CHARACTERS } from "../../../demo-content/bass-full/visuals";
import { LanguageSetting, MenuButton, MenuChoice, MenuConfirm, MenuLayer, MenuPanel, MenuSection, MenuSelect, MenuSlider, MenuTabs, MenuToggle, menuStyles, slotNumber, SlotsPanel, SoundSettings, SubtitlesSetting, type MenuQuestion, type SlotTexts } from "../../components/game-menu/GameMenu";
import { DebugMenu } from "../../components/debug/DebugMenu";
import { localStorageAdapter } from "../../lib/platform-web";
import { useMobileInputStore } from "../../store/mobileInputStore";
import { fosterVariants, SkipHint, Subtitle, useFoster } from "../bass-opening/BassOpening";
import { BassGame, type BassGameProps } from "../bass-ref/BassRef";
import { MonitorPreview, MonitorScene } from "../../components/monitor/MonitorScene";
import { frameChoices, monitorStyle, useMonitor } from "../../components/monitor/monitors";
import { ScreenEffect, ScreenSettings } from "../../components/screen-effect/ScreenEffect";
import { BassCursor } from "../bass-ref/BassCursor";
import { resetHelp } from "../bass-ref/helpTips";
import { activateLang, readyVoices, strings, translateRules, useLang, useStrings, voiceUrls } from "../bass-ref/lang";
import type { Lang, Strings } from "../bass-ref/strings";
import { BassLabel } from "../bass-ref/BassLabel";
import { bassAudioSettings, bassSettings, useBassPreferences } from "../bass-ref/bassSettings";
import { loadBassFont, type BassFont } from "../bass-ref/bassText";
import { SPEECH_COLORS } from "../bass-ref/characters";
import LincTerminal from "./LincTerminal";
import { TitleBackdrop } from "./TitleBackdrop";
import theme from "./bass.module.css";

const display = Jersey_15({ subsets: ["latin", "latin-ext"], weight: "400", variable: "--font-bass-display" });
for (const [id, color] of Object.entries(SKY_COLORS)) SPEECH_COLORS[id] ??= color;
const GAME: Pick<BassGameProps, "content" | "rules" | "start" | "characters" | "playerCharacters" | "title" | "blurb"> = {
  content: BASS_FULL_CONTENT, rules: BASS_FULL_RULES, start: BASS_FULL_START,
  characters: { ...OPENING_CHARACTERS, ...MACHINE_CHARACTERS, ...SKY_CHARACTERS, "workshop-jobsworth": WORKSHOP_JOBSWORTH },
  playerCharacters: { ...WORKSHOP_PLAYER_CHARACTERS, ...FURNACE_PLAYER_CHARACTERS },
  title: "Beneath a Steel Sky · Aventura",
  blurb: "",
};
const FOSTER_LOOK = { game: GAME, playerSets: SKY_PLAYER_SETS, playerSet: (flags: Record<string, unknown>) => String(flags["foster.set"] ?? 1) };
const FOSTER_VARIANTS = fosterVariants(FOSTER_LOOK);
const PROJECT = "https://github.com/DanielMartinezSebastian/pointclick-engine";
const TEST_SOUND = "/assets/demos/bass-ref/sfx/section-3-6.wav";

/** The frames go in packs made by the build (scripts/bass-packs.ts); in development they are requested one by one, to see the changes. */
let packsAsked = false;
/** Loads a room ahead, with the Foster that will appear in it. */
const warmUp = (sceneId: string, look = "1") => {
  const scene = BASS_FULL_CONTENT.scenes.find((s) => s.id === sceneId);
  return scene ? preloadScene(toRuntimeScene(scene), { characters: GAME.characters, player: SKY_PLAYER_SETS[look]?.[sceneId] ?? GAME.playerCharacters?.[sceneId] ?? OPENING_PLAYER_CHARACTERS[sceneId as keyof typeof OPENING_PLAYER_CHARACTERS] }) : Promise.resolve();
};
const INTRO = cutsceneAssets(intro as unknown as CutsceneSequence);
/** What a new game needs, in order: the introduction, the first room and the voices. */
const warmUpNewGame = (signal: AbortSignal) => preloadImages(INTRO.images).then(() => (signal.aborted ? undefined : warmUp(BASS_FULL_START))).then(() => preloadAudio(INTRO.audio, signal));
/** The music that was playing in a saved game. */
const warmUpMusic = ({ flags }: GameSnapshot) => (/^\d-\d+$/.test(String(flags.music)) ? preloadAudio([musicUrl(String(flags.music))]) : undefined);

/** Six slots. The `v1` changes if the content is ever unable to load earlier saved games. */
const slots = createSaveSlots(localStorageAdapter, { gameId: "pointclick-bass:v1" });

const pad = (n: number) => String(n).padStart(2, "0");
const duration = (ms: number) => { const minutes = Math.floor(ms / 60_000); return `${pad(Math.floor(minutes / 60))} h ${pad(minutes % 60)} min`; };
const date = (ms: number) => { const d = new Date(ms); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} · ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const ago = (ms: number, t: Strings) => { const minutes = Math.floor((Date.now() - ms) / 60_000); return minutes < 1 ? t.now : minutes < 60 ? t.minutesAgo(minutes) : date(ms); };
const slotTexts = (t: Strings): SlotTexts => ({
  title: t.slots, save: t.save, load: t.load, slot: t.slot, empty: t.empty, corrupt: t.corrupt, incompatible: t.incompatible, name: t.slotName,
  saveIn: t.saveIn, loadFrom: t.loadFrom, stored: t.stored, back: t.back, played: t.played, place: (id) => t.place[placeOf(id)], duration, date,
});
/** What is worth loading ahead from each room, with the voices of whatever can be talked about in it. */
const sceneAhead = (id: string) => { const { lines, audio, scenes } = bassAhead(id); return { scenes, audio: [...voiceUrls(lines), ...audio] }; };
/** The introduction with subtitles in another language. The original had none: they are our translation of what is heard. */
function introIn(lang: Lang): CutsceneSequence {
  const sequence = intro as unknown as CutsceneSequence;
  if (lang === "es") return sequence;
  const line = (voice: string) => introLines[lang][Number(/voice-(\d+)/.exec(voice)?.[1])];
  return { ...sequence, steps: sequence.steps.map((step) => ("voice" in step && step.text ? { ...step, text: line(step.voice) || step.text } : step)) };
}

/** A game under way: it mounts again, with its runtime, every time one is started or loaded. */
interface Session { id: number; /** Point to go back to (the loaded one, or the entrance to the room), with the key of the engine's saving. */ memory: Map<string, string>; resume: boolean; playedMs: number }
type Panel = "save" | "load" | "options" | "credits" | "original" | "help";
type Stage = "title" | "intro" | "game" | "death";

/** Beneath a Steel Sky* whole, with its start menu, its pause and its saved games. */
export default function BassAdventure() {
  const [stage, setStage] = useState<Stage>("title");
  const [session, setSession] = useState<Session | null>(null);
  const [paused, setPaused] = useState(false);
  const [panels, setPanels] = useState<Panel[]>([]);
  const [question, setQuestion] = useState<MenuQuestion | null>(null);
  const [saved, setSaved] = useState<SaveSlot[] | null>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [canSave, setCanSave] = useState<true | string>(true);
  const [font, setFont] = useState<BassFont | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<GameRuntime | null>(null);
  const savingRef = useRef<ReturnType<typeof watchSaving> | null>(null);
  /** Clock of the game when it was mounted and time played at the last save: that is how to know whether there is something to lose. */
  const startedAt = useRef(0);
  const savedPlayed = useRef<number | null>(null);
  /** "Save and go back": on saving successfully, it goes out to the start. */
  const [leaving, setLeaving] = useState(false);
  const preferences = useBassPreferences(), { subtitles, volumes: audio } = preferences;
  const lang = useLang(), t = useStrings();
  const [rules, setRules] = useState(BASS_FULL_RULES);
  const phrases = useMemo(() => new Map(rules.map((rule) => [rule.key, rule.phrases[0] ?? ""])), [rules]);
  const layer = useMemo(() => <LincTerminal texts={(id) => phrases.get(`t.${id}`) ?? ""} />, [phrases]);
  const sequence = useMemo(() => introIn(lang), [lang]);
  const playerCharacters = useFoster(FOSTER_LOOK);
  // The introduction plays where the game will: inside the chosen monitor, or over the whole window.
  const chosen = useMonitor(preferences.frame), monitor = preferences.fillView || preferences.bareView ? null : chosen;
  // An animation that fills the room is seen whole, however close the view was.
  const movie = useWorldStateStore((s) => Boolean(s.flags["p.movie"]));
  const linc = useSyncExternalStore(lincTerminal.subscribe, lincTerminal.get, lincTerminal.get);

  useEffect(() => { if (!packsAsked && process.env.NODE_ENV === "production") { packsAsked = true; void loadImagePacks("/assets/packs/bass/index.json"); } }, []);
  useEffect(() => { void loadBassFont().then(setFont); const read = () => setSaved(slots.list()); read(); window.addEventListener("storage", read); return () => window.removeEventListener("storage", read); }, []);

  useEffect(activateLang, []);
  useEffect(() => {
    let current = true;
    document.documentElement.lang = lang;
    // Without a network for another language, the one there was stays.
    translateRules(BASS_FULL_RULES, lang).then((next) => { if (current) setRules(next); }, () => undefined);
    return () => { current = false; };
  }, [lang]);

  const played = useCallback(() => (session?.playedMs ?? 0) + (runtimeRef.current ? runtimeRef.current.getClock().now() - startedAt.current : 0), [session]);
  const dirty = () => savedPlayed.current === null || played() - savedPlayed.current > 100;

  const open = (panel: Panel) => { setMessage(null); setPanels((all) => [...all, panel]); };
  const back = () => { setLeaving(false); setMessage(null); setPanels((all) => all.slice(0, -1)); };
  const closeAll = () => { setPanels([]); setQuestion(null); setLeaving(false); setMessage(null); setPaused(false); };

  const begin = (memory: Map<string, string>, resume: boolean, playedMs: number) => {
    closeAll();
    readyVoices();
    savedPlayed.current = resume ? playedMs : null;
    setSession((last) => ({ id: (last?.id ?? 0) + 1, memory, resume, playedMs }));
    setStage("game");
  };
  const newGame = () => { closeAll(); readyVoices(); setStage("intro"); };
  const toTitle = () => { closeAll(); setSession(null); setStage("title"); };
  const loadSlot = (index: number) => {
    const slot = slots.list()[index], snapshot: GameSnapshot | null = slots.load(index);
    if (!snapshot || slot?.status !== "saved") { setSaved(slots.list()); setMessage({ text: t.cantLoad, error: true }); return; }
    begin(new Map([[SAVE_STORAGE_KEY, JSON.stringify(snapshot)]]), true, slot.info.playedMs);
  };
  const retry = () => { const memory = session?.memory; if (memory?.size) begin(memory, true, played()); else newGame(); };

  const pause = useCallback(() => {
    const runtime = runtimeRef.current;
    if (!runtime || runtime.isPaused()) return;
    setPreview(captureGameImage());
    setCanSave(savingRef.current?.ready() ? true : strings().saveBlocked);
    useMobileInputStore.getState().deactivate();
    runtime.pause();
    setPaused(true);
  }, []);
  const resume = () => { closeAll(); runtimeRef.current?.resume(); };

  // From the menu, what is going to be seen is loaded ahead: the room of "Continue", if there is a saved game, and then what a new one needs. It
  // stops on starting to play: the network is for the room.
  const playing = stage === "game" || stage === "death";
  useEffect(() => {
    if (playing) return;
    const last = slots.latest(), saved = last && slots.load(last.index);
    const leave = new AbortController();
    void (saved ? warmUp(saved.sceneId, String(saved.flags["foster.set"] ?? 1)).then(() => warmUpMusic(saved)) : Promise.resolve()).then(() => { if (!leave.signal.aborted) void warmUpNewGame(leave.signal); });
    return () => leave.abort();
  }, [playing]);

  // Escape (or P) opens the pause; with it open, the keys belong to the top layer.
  useEffect(() => {
    if (stage !== "game" || paused) return;
    const onKey = (e: KeyboardEvent) => { if (!e.repeat && !e.defaultPrevented && (e.key === "Escape" || e.key.toLowerCase() === "p")) { e.preventDefault(); pause(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stage, paused, pause]);

  const write = (index: number, name: string) => {
    const runtime = runtimeRef.current;
    setQuestion(null);
    if (!runtime) return;
    // Each routine writes down where it is before the game is copied.
    runtime.emit({ type: "custom", name: SKY_SAVE });
    const playedMs = played();
    const result = slots.save(index, captureSnapshot(), { name, savedAt: Date.now(), playedMs, ...(preview ? { thumbnail: preview } : {}) });
    setSaved(slots.list());
    if (!result.ok) { setMessage({ text: t.noRoom, error: true }); return; }
    savedPlayed.current = playedMs;
    if (leaving) toTitle(); else setMessage({ text: t.saved(slotNumber(index)) });
  };
  const askSave = (index: number, name: string) => {
    const slot = slots.list()[index]!;
    if (slot.status === "empty") { write(index, name); return; }
    setQuestion({ title: t.overwrite(slotNumber(index)), text: t.overwriteText, detail: slot.status === "saved" ? `${slot.info.name} · ${t.place[placeOf(slot.info.sceneId)]} · ${date(slot.info.savedAt)}` : t[slot.status],
      actions: [{ label: t.overwriteDo, primary: true, run: () => write(index, name) }] });
  };
  const askLoad = (index: number) => {
    if (stage !== "game" || !dirty()) { loadSlot(index); return; }
    setQuestion({ title: t.loadOther, text: t.lost, actions: [{ label: t.load, primary: true, run: () => { setQuestion(null); loadSlot(index); } }] });
  };
  const askTitle = () => {
    if (!dirty()) { toTitle(); return; }
    const last = slots.latest();
    setQuestion({ title: t.toTitle, text: t.lost, ...(last ? { detail: `${t.lastSaved}: ${t.place[placeOf(last.info.sceneId)]} · ${ago(last.info.savedAt, t)}` } : {}),
      actions: [
        ...(canSave === true ? [{ label: t.saveAndLeave, primary: true, run: () => { setQuestion(null); setLeaving(true); open("save"); } }] : []),
        { label: t.leave, danger: true, run: toTitle },
      ] });
  };

  const debugRooms = useMemo(() => bassRooms(t.place), [t]);
  const debugItems = useMemo(() => bassItems((key) => phrases.get(key)), [phrases]);
  const debugGo = (room: string, at?: [number, number]) => {
    const runtime = stage === "game" ? runtimeRef.current : null;
    runtime?.emit({ type: "custom", name: SKY_SAVE });
    const snapshot = bassAt(room, at, runtime ? captureSnapshot() : null);
    if (snapshot) begin(new Map([[SAVE_STORAGE_KEY, JSON.stringify(snapshot)]]), true, played());
  };
  const content = useMemo(() => {
    const memory = session?.memory ?? new Map<string, string>();
    return { ...GAME.content, storage: { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => { memory.set(key, value); }, removeItem: (key: string) => { memory.delete(key); } } };
  }, [session]);
  const onRuntime = (runtime: GameRuntime) => {
    runtimeRef.current = runtime;
    startedAt.current = runtime.getClock().now();
    const saving = watchSaving(runtime);
    savingRef.current = saving;
    const offs = [installBassAlarm(runtime), installBassWorkshop(runtime), installBassMachine(runtime), installBassFurnace(runtime), installSkies(runtime)];
    // On getting control back in each new room, where "Try again" goes after a death is written down.
    let entered = false;
    const mark = () => {
      if (!entered || !saving.ready()) return;
      entered = false;
      runtime.emit({ type: "custom", name: SKY_SAVE });
      runtime.executeCommand({ type: "game:save" });
    };
    offs.push(
      runtime.on("custom", (event) => { if (event.name === OPENING_DEATH) { runtime.pause(); closeAll(); setStage("death"); } }),
      runtime.on("scene:changed", () => { entered = true; setTimeout(mark, 500); }),
      runtime.on("input:lockChanged", () => queueMicrotask(mark)),
      runtime.on("script:finished", ({ lane }) => { if (!lane) queueMicrotask(mark); }),
      saving.dispose,
    );
    return () => { entered = false; offs.forEach((off) => off()); };
  };

  const latest = saved?.reduce<Extract<SaveSlot, { status: "saved" }> | null>((best, s) => (s.status === "saved" && (!best || s.info.savedAt > best.info.savedAt) ? s : best), null) ?? null;
  const volumes = useMemo(() => ({ voice: bassAudioSettings.getEffectiveVolume("voice"), sound: bassAudioSettings.getEffectiveVolume("sfx"), music: bassAudioSettings.getEffectiveVolume("music") }), [audio]); // eslint-disable-line react-hooks/exhaustive-deps
  const top = question ? "question" : panels.at(-1);
  const layered = stage === "title" || stage === "death" || paused;

  return (
    <div ref={rootRef} className={`${theme.root} ${display.variable}`}>
      {stage === "game" && session && (
        <BassGame key={session.id} {...GAME} rules={rules} layer={layer} content={content} resume={session.resume} playerCharacters={playerCharacters} playerVariants={FOSTER_VARIANTS} sceneAhead={sceneAhead} onRuntime={onRuntime} onMenu={pause} wholeView={movie || linc.open || linc.sheet !== null || linc.credits.length > 0} fullscreenRef={rootRef} />
      )}
      {stage === "intro" && (
        <div className={theme.intro} data-monitor={monitor ? "" : undefined} style={monitor ? monitorStyle(monitor, { distance: preferences.distance }) : undefined}>{monitor && <MonitorScene monitor={monitor} />}<div>
          <CutscenePlayer style={{ position: "absolute", inset: 0 }} sequence={sequence} onEnd={() => begin(new Map(), false, 0)} volumes={volumes} skipHint={<SkipHint />}
            renderSubtitle={(text, speaker) => (subtitles ? <Subtitle font={font} text={text} speaker={speaker} /> : null)} />
          <ScreenEffect choice={preferences} />
        </div></div>
      )}
      {(stage === "title" || stage === "death") && <TitleBackdrop still={stage === "death"} />}
      {stage === "title" && panels.at(-1) === "options" && <MonitorPreview frame={preferences.frame} distance={preferences.distance} picture="/assets/lab/monitors/bass.webp" />}
      {/* Once it is known whether there are saved games it mounts again: that way "Continue" starts chosen. */}
      {stage === "title" && (
        <MenuLayer key={String(saved !== null)} label={t.mainMenu} active={!top} dim={false} className={theme.title}>
          <h1>Beneath a<br />Steel Sky<small>{t.tagline}</small></h1>
          <MenuPanel title={t.mainMenu}>
            <div className={menuStyles.stack}>
              {latest && <MenuButton primary detail={`${t.place[placeOf(latest.info.sceneId)]} · ${duration(latest.info.playedMs)}`} onClick={() => loadSlot(latest.index)}>{t.continue}</MenuButton>}
              <MenuButton primary={saved !== null && !latest} onClick={newGame}>{t.newGame}</MenuButton>
              <MenuButton disabled={!saved?.some((s) => s.status !== "empty")} onClick={() => open("load")}>{t.loadGame}</MenuButton>
              <MenuButton onClick={() => open("options")}>{t.options}</MenuButton>
              <MenuButton onClick={() => open("credits")}>{t.credits}</MenuButton>
            </div>
          </MenuPanel>
          <footer>
            <p><span>{t.originalGame}</span> · © Revolution Software<br /><span>{t.engineBy}</span> · Daniel Martínez Sebastián<br /><span>{t.modified}</span></p>
            <nav><a href="/demos">← Demos</a><a href={PROJECT} target="_blank" rel="noreferrer">{t.viewProject} ↗</a></nav>
          </footer>
        </MenuLayer>
      )}
      {stage === "death" && (
        <MenuLayer label={t.dead} active={!top}>
          <MenuPanel title={t.dead}>
            <p className={theme.lead}>{t.retryNote}</p>
            <div className={menuStyles.stack}>
              <MenuButton primary onClick={retry}>{t.retry}</MenuButton>
              <MenuButton disabled={!latest} onClick={() => open("load")}>{t.loadGame}</MenuButton>
              <MenuButton onClick={toTitle}>{t.mainMenu}</MenuButton>
            </div>
          </MenuPanel>
        </MenuLayer>
      )}
      {stage === "game" && paused && (
        <MenuLayer label={t.pause} active={!top} onBack={resume}>
          <MenuPanel title={t.pause}>
            <div className={menuStyles.stack}>
              <MenuButton primary onClick={resume}>{t.resume}</MenuButton>
              <MenuButton onClick={() => open("save")}>{t.saveGame}</MenuButton>
              <MenuButton disabled={!saved?.some((s) => s.status !== "empty")} onClick={() => open("load")}>{t.loadGame}</MenuButton>
              <MenuButton onClick={() => open("options")}>{t.options}</MenuButton>
              <MenuButton onClick={() => open("help")}>{t.howTo}</MenuButton>
              <MenuButton onClick={() => open("credits")}>{t.credits}</MenuButton>
              <MenuButton onClick={askTitle}>{t.mainMenu}</MenuButton>
            </div>
          </MenuPanel>
        </MenuLayer>
      )}
      {layered && panels.map((panel, i) => (
        <MenuLayer key={i} label={panel} active={top === panel && i === panels.length - 1} onBack={back}>
          {(panel === "save" || panel === "load") && saved && (
            <SlotsPanel slots={saved} mode={panel} canSave={canSave} suggestion={t.place[placeOf(getSceneState().sceneId)]} preview={preview} message={message} texts={slotTexts(t)}
              onMode={stage === "game" && !leaving ? (mode) => { setMessage(null); setPanels((all) => [...all.slice(0, -1), mode]); } : undefined}
              onSave={askSave} onLoad={askLoad} onBack={back} />
          )}
          {panel === "options" && <Options onBack={back} />}
          {panel === "help" && <Help onBack={back} onReplay={() => { resetHelp(); resume(); }} />}
          {panel === "credits" && <Credits onBack={back} onOriginal={() => open("original")} />}
          {panel === "original" && (
            <MenuPanel title={t.originalCredits} size="medium" onClose={back} closeLabel={t.back} footer={<><span>Beneath a Steel Sky</span><MenuButton primary onClick={back}>{t.back}</MenuButton></>}>
              <dl className={theme.original}>{originalCredits(phrases).map(({ role, names }) => <div key={role}><dt>{role}</dt>{names && <dd>{names}</dd>}</div>)}</dl>
            </MenuPanel>
          )}
        </MenuLayer>
      ))}
      {question && <MenuLayer label={question.title} active onBack={() => setQuestion(null)}><MenuConfirm question={question} cancelLabel={t.cancel} onCancel={() => setQuestion(null)} /></MenuLayer>}
      <DebugMenu game="BASS" rooms={debugRooms} go={debugGo}
        where={() => (stage === "game" && runtimeRef.current ? { room: roomNumber(getSceneState().sceneId), ...pixelOf(getSceneState().playerPosition) } : null)}
        items={debugItems} held={() => (stage === "game" ? getInventoryState().slots.flatMap((slot) => (slot ? [slot.id] : [])) : [])} give={(id) => { runtimeRef.current?.runScript([act.giveItem(id)], { lane: "debug" }); }}
        state={() => ({ brief: { idioma: lang, bloqueado: getInputLockState().inputLocked, pausa: paused, vista: preferences.fillView ? "llena" : "entera" }, save: stage === "game" && runtimeRef.current ? captureSnapshot() : null })} />
      <BassCursor />
    </div>
  );
}

/** How to play, in the game's lettering. On phones they are the same tips that come out while playing, and they can be repeated. */
function Help({ onBack, onReplay }: { onBack: () => void; onReplay: () => void }) {
  const t = useStrings(), h = t.help;
  const [touch] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  return (
    <MenuPanel title={t.howTo} size="medium" onClose={onBack} closeLabel={t.back}
      footer={<>{touch ? <MenuButton onClick={onReplay}>{t.replay}</MenuButton> : <span />}<MenuButton primary onClick={onBack}>{t.back}</MenuButton></>}>
      <ul className={theme.help}>{(touch ? [h.touch, h.use, h.stick, h.move, h.names, h.bag, h.held, h.terminal] : t.mouseHelp).map((text) => <li key={text}><BassLabel text={text} maxWidth={230} /></li>)}</ul>
    </MenuPanel>
  );
}

function Options({ onBack }: { onBack: () => void }) {
  const t = useStrings(), lang = useLang();
  const [tab, setTab] = useState("sound");
  const { voices, largeText, bareView, fillView, frame, distance, screen, tint, strength, moving, volumes: audio } = useBassPreferences(), frames = frameChoices(lang, "bass", frame);
  const [desktop] = useState(() => !window.matchMedia("(pointer: coarse)").matches);
  const test = () => { const sound = new Audio(TEST_SOUND); sound.volume = bassAudioSettings.getEffectiveVolume("sfx"); void sound.play().catch(() => undefined); };
  return (
    <MenuPanel title={t.options} size="wide" onClose={onBack} closeLabel={t.back}
      footer={<><MenuButton onClick={bassSettings.reset}>{t.reset}</MenuButton><MenuButton primary onClick={onBack}>{t.done}</MenuButton></>}>
      <MenuTabs tabs={[{ id: "sound", label: t.sound }, { id: "text", label: t.language }]} value={tab} onChange={setTab} />
      <div className={menuStyles.sections}>
        <MenuSection title={t.sound} active={tab === "sound"}>
          <SoundSettings settings={bassSettings} />
          <MenuButton onClick={test} disabled={audio.masterMuted}>{t.testSound}</MenuButton>
        </MenuSection>
        <MenuSection title={t.languageAndText} active={tab === "text"}>
          <LanguageSetting settings={bassSettings} />
          <MenuToggle label={t.voices} note={t.voicesNote} value={voices} onChange={(value) => { bassSettings.set({ voices: value }); readyVoices(); }} />
          <SubtitlesSetting settings={bassSettings} />
          <MenuChoice label={t.textSize} options={[{ id: "normal", label: t.normal }, { id: "large", label: t.large }]} value={largeText ? "large" : "normal"} onChange={(id) => bassSettings.set({ largeText: id === "large" })} />
          {desktop && <MenuChoice label={t.framing} options={[{ id: "room", label: t.wholeRoom }, { id: "fill", label: t.fill }]} value={fillView ? "fill" : "room"} onChange={(id) => bassSettings.set({ fillView: id === "fill" })} />}
          {desktop && <MenuSelect reveals label={frames.label} options={frames.options} value={frame} onChange={(id) => bassSettings.set({ frame: id, ...(id === "simple" ? {} : { fillView: false, bareView: false }) })} />}
          {desktop && frame !== "simple" && <MenuSlider label={frames.distance} value={distance} onChange={(next) => bassSettings.set({ distance: next })} />}
          <ScreenSettings lang={lang} choice={{ screen, tint, strength, moving }} sample="/assets/lab/monitors/bass.webp" onChange={bassSettings.set} />
          {desktop && <MenuToggle label={t.frameBar} value={!bareView} onChange={(value) => bassSettings.set({ bareView: !value })} />}
          <p className={theme.lead}>{t.kept}</p>
        </MenuSection>
      </div>
    </MenuPanel>
  );
}

function Credits({ onBack, onOriginal }: { onBack: () => void; onOriginal: () => void }) {
  const t = useStrings();
  return (
    <MenuPanel title={t.credits} size="wide" onClose={onBack} closeLabel={t.back} footer={<><span>pointclick-engine</span><MenuButton onClick={onBack}>{t.back}</MenuButton></>}>
      <div className={theme.credits}>
        <section>
          <h3>{t.originalGame}</h3>
          <strong>Beneath a Steel Sky</strong>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="Revolution" src="/assets/demos/bass-opening/intro/screen-01.png" />
          <p>© Revolution Software<br /><span>{t.withGibbons}</span><br />{t.modified}<br /><a href="/assets/demos/bass/readme.txt" target="_blank" rel="noreferrer">{t.license} ↗</a></p>
          <MenuButton onClick={onOriginal}>{t.viewOriginal}</MenuButton>
        </section>
        <section>
          <h3>{t.engineBy}</h3>
          <strong>Point &amp; Click Game Engine</strong>
          <p><span>{t.createdBy}</span><br />Daniel Martínez Sebastián</p>
          <p><span>{t.engineKind}</span></p>
          <a className={menuStyles.button} data-primary data-autofocus href={PROJECT} target="_blank" rel="noreferrer">{t.viewGithub} ↗</a>
        </section>
      </div>
    </MenuPanel>
  );
}
