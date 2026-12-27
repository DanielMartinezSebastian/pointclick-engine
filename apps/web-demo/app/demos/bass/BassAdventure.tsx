"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Jersey_15 } from "next/font/google";
import {
  captureSnapshot, createSaveSlots, cutsceneAssets, getSceneState, SAVE_STORAGE_KEY, toRuntimeScene,
  type CutsceneSequence, type GameRuntime, type GameSnapshot, type SaveSlot,
} from "@pointclick-engine/engine-core";
import { captureGameImage, CutscenePlayer, loadImagePacks, preloadAudio, preloadImages, preloadScene } from "@pointclick-engine/engine-renderer-r3f";
import { OPENING_DEATH } from "../../../demo-content/bass-opening";
import intro from "../../../demo-content/bass-opening/intro.json";
import { OPENING_CHARACTERS, OPENING_PLAYER_CHARACTERS } from "../../../demo-content/bass-opening/visuals";
import { BASS_FULL_CONTENT, BASS_FULL_RULES, BASS_FULL_START } from "../../../demo-content/bass-full";
import { bassAhead } from "../../../demo-content/bass-full/ahead";
import { installBassAlarm } from "../../../demo-content/bass-full/alarm";
import { installBassWorkshop } from "../../../demo-content/bass-full/cycle";
import { installBassFurnace } from "../../../demo-content/bass-full/furnace";
import { installBassMachine } from "../../../demo-content/bass-full/machine";
import { FURNACE_PLAYER_CHARACTERS, MACHINE_CHARACTERS } from "../../../demo-content/bass-full/machineVisuals";
import { ORIGINAL_CREDITS, placeOf } from "../../../demo-content/bass-full/places";
import { lincTerminal } from "../../../demo-content/bass-full/sky/terminal";
import { watchSaving } from "../../../demo-content/bass-full/saving";
import { installSkies, SKY_CHARACTERS, SKY_COLORS, SKY_PLAYER_SETS } from "../../../demo-content/bass-full/sky";
import { musicUrl } from "../../../demo-content/bass-full/sky/load";
import { SKY_SAVE } from "../../../demo-content/bass-full/sky/runtime";
import { WORKSHOP_JOBSWORTH, WORKSHOP_PLAYER_CHARACTERS } from "../../../demo-content/bass-full/visuals";
import { MenuButton, MenuChoice, MenuConfirm, MenuLayer, MenuPanel, MenuSection, MenuSlider, MenuTabs, MenuToggle, menuStyles, slotNumber, SlotsPanel, type MenuQuestion, type SlotTexts } from "../../components/game-menu/GameMenu";
import { localStorageAdapter } from "../../lib/platform-web";
import { useMobileInputStore } from "../../store/mobileInputStore";
import { fosterVariants, SkipHint, Subtitle, useFoster } from "../bass-opening/BassOpening";
import { BassGame, type BassGameProps } from "../bass-ref/BassRef";
import { BassCursor } from "../bass-ref/BassCursor";
import { HELP, resetHelp } from "../bass-ref/helpTips";
import { BassLabel } from "../bass-ref/BassLabel";
import { bassAudioSettings, loadBassSettings, resetBassSettings, setBassPreferences, useBassAudio, useBassPreferences } from "../bass-ref/bassSettings";
import { loadBassFont, type BassFont } from "../bass-ref/bassText";
import { SPEECH_COLORS } from "../bass-ref/characters";
import LincTerminal from "./LincTerminal";
import theme from "./bass.module.css";

const display = Jersey_15({ subsets: ["latin", "latin-ext"], weight: "400", variable: "--font-bass-display" });
const TEXTS = new Map(BASS_FULL_RULES.map((rule) => [rule.key, rule.phrases[0] ?? ""]));
for (const [id, color] of Object.entries(SKY_COLORS)) SPEECH_COLORS[id] ??= color;
const GAME: Pick<BassGameProps, "content" | "rules" | "start" | "characters" | "playerCharacters" | "layer" | "title" | "blurb"> = {
  content: BASS_FULL_CONTENT, rules: BASS_FULL_RULES, start: BASS_FULL_START,
  characters: { ...OPENING_CHARACTERS, ...MACHINE_CHARACTERS, ...SKY_CHARACTERS, "workshop-jobsworth": WORKSHOP_JOBSWORTH },
  playerCharacters: { ...WORKSHOP_PLAYER_CHARACTERS, ...FURNACE_PLAYER_CHARACTERS },
  layer: <LincTerminal texts={(id) => TEXTS.get(`t.${id}`) ?? ""} />,
  title: "Beneath a Steel Sky · Aventura",
  blurb: "",
};
const FOSTER_LOOK = { game: GAME, playerSets: SKY_PLAYER_SETS, playerSet: (flags: Record<string, unknown>) => String(flags["foster.set"] ?? 1) };
const FOSTER_VARIANTS = fosterVariants(FOSTER_LOOK);
const PROJECT = "https://github.com/DanielMartinezSebastian/pointclick-engine";
const TEST_SOUND = "/assets/demos/bass-ref/sfx/section-3-6.wav";

/** Los fotogramas van en paquetes que genera el build (scripts/bass-packs.ts); en desarrollo se piden sueltos, para ver los cambios. */
let packsAsked = false;
/** Adelanta la carga de una sala con el Foster que saldrá en ella. */
const warmUp = (sceneId: string, look = "1") => {
  const scene = BASS_FULL_CONTENT.scenes.find((s) => s.id === sceneId);
  return scene ? preloadScene(toRuntimeScene(scene), { characters: GAME.characters, player: SKY_PLAYER_SETS[look]?.[sceneId] ?? GAME.playerCharacters?.[sceneId] ?? OPENING_PLAYER_CHARACTERS[sceneId as keyof typeof OPENING_PLAYER_CHARACTERS] }) : Promise.resolve();
};
const INTRO = cutsceneAssets(intro as unknown as CutsceneSequence);
/** Lo de una partida nueva, en orden: la introducción, la primera sala y las voces. */
const warmUpNewGame = (signal: AbortSignal) => preloadImages(INTRO.images).then(() => (signal.aborted ? undefined : warmUp(BASS_FULL_START))).then(() => preloadAudio(INTRO.audio, signal));
/** La música que sonaba en una partida guardada. */
const warmUpMusic = ({ flags }: GameSnapshot) => (/^\d-\d+$/.test(String(flags.music)) ? preloadAudio([musicUrl(String(flags.music))]) : undefined);

/** Seis ranuras. El `v1` cambia si alguna vez el contenido deja de poder cargar las partidas anteriores. */
const slots = createSaveSlots(localStorageAdapter, { gameId: "pointclick-bass:v1" });

const pad = (n: number) => String(n).padStart(2, "0");
const duration = (ms: number) => { const minutes = Math.floor(ms / 60_000); return `${pad(Math.floor(minutes / 60))} h ${pad(minutes % 60)} min`; };
const date = (ms: number) => { const d = new Date(ms); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} · ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const ago = (ms: number) => { const minutes = Math.floor((Date.now() - ms) / 60_000); return minutes < 1 ? "hace un momento" : minutes < 60 ? `hace ${minutes} min` : date(ms); };
const SLOT_TEXTS: SlotTexts = {
  title: "Partidas", save: "Guardar", load: "Cargar", slot: (n) => `Partida ${n}`, empty: "Vacía", corrupt: "No se puede leer", incompatible: "De otra versión", name: "Nombre de la partida",
  saveIn: (n) => `Guardar en ${n}`, loadFrom: (n) => `Cargar la ${n}`, stored: "Guardado en este navegador", back: "Volver", played: "Tiempo jugado", place: placeOf, duration, date,
};

/** Una partida en curso: se monta de nuevo, con su runtime, cada vez que se empieza o se carga. */
interface Session { id: number; /** Punto al que volver (el cargado o la entrada en la sala), con la clave del guardado del motor. */ memory: Map<string, string>; resume: boolean; playedMs: number }
type Panel = "save" | "load" | "options" | "credits" | "original" | "help";
type Stage = "title" | "intro" | "game" | "death";

const SAVE_BLOCKED = "Ahora no se puede guardar: espera a que acabe la escena o la conversación.";

/** *Beneath a Steel Sky* entero, con su menú de inicio, su pausa y sus partidas guardadas. */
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
  /** Reloj de la partida al montarla y tiempo jugado en el último guardado: con eso se sabe si hay algo que perder. */
  const startedAt = useRef(0);
  const savedPlayed = useRef<number | null>(null);
  /** «Guardar y volver»: al guardar con éxito, sale al inicio. */
  const [leaving, setLeaving] = useState(false);
  const audio = useBassAudio();
  const { subtitles } = useBassPreferences();
  const playerCharacters = useFoster(FOSTER_LOOK);
  const linc = useSyncExternalStore(lincTerminal.subscribe, lincTerminal.get, lincTerminal.get);

  useEffect(() => { if (!packsAsked && process.env.NODE_ENV === "production") { packsAsked = true; void loadImagePacks("/assets/packs/bass/index.json"); } }, []);
  useEffect(() => { loadBassSettings(); void loadBassFont().then(setFont); const read = () => setSaved(slots.list()); read(); window.addEventListener("storage", read); return () => window.removeEventListener("storage", read); }, []);

  const played = useCallback(() => (session?.playedMs ?? 0) + (runtimeRef.current ? runtimeRef.current.getClock().now() - startedAt.current : 0), [session]);
  const dirty = () => savedPlayed.current === null || played() - savedPlayed.current > 100;

  const open = (panel: Panel) => { setMessage(null); setPanels((all) => [...all, panel]); };
  const back = () => { setLeaving(false); setMessage(null); setPanels((all) => all.slice(0, -1)); };
  const closeAll = () => { setPanels([]); setQuestion(null); setLeaving(false); setMessage(null); setPaused(false); };

  const begin = (memory: Map<string, string>, resume: boolean, playedMs: number) => {
    closeAll();
    savedPlayed.current = resume ? playedMs : null;
    setSession((last) => ({ id: (last?.id ?? 0) + 1, memory, resume, playedMs }));
    setStage("game");
  };
  const newGame = () => { closeAll(); setStage("intro"); };
  const toTitle = () => { closeAll(); setSession(null); setStage("title"); };
  const loadSlot = (index: number) => {
    const slot = slots.list()[index], snapshot: GameSnapshot | null = slots.load(index);
    if (!snapshot || slot?.status !== "saved") { setSaved(slots.list()); setMessage({ text: "Esta partida no se puede cargar.", error: true }); return; }
    begin(new Map([[SAVE_STORAGE_KEY, JSON.stringify(snapshot)]]), true, slot.info.playedMs);
  };
  const retry = () => { const memory = session?.memory; if (memory?.size) begin(memory, true, played()); else newGame(); };

  const pause = useCallback(() => {
    const runtime = runtimeRef.current;
    if (!runtime || runtime.isPaused()) return;
    setPreview(captureGameImage());
    setCanSave(savingRef.current?.ready() ? true : SAVE_BLOCKED);
    useMobileInputStore.getState().deactivate();
    runtime.pause();
    setPaused(true);
  }, []);
  const resume = () => { closeAll(); runtimeRef.current?.resume(); };

  // Desde el menú se adelanta lo que se va a ver: la sala de «Continuar», si hay partida, y después lo de una nueva.
  // Al empezar a jugar se deja: la red es para la sala.
  const playing = stage === "game" || stage === "death";
  useEffect(() => {
    if (playing) return;
    const last = slots.latest(), saved = last && slots.load(last.index);
    const leave = new AbortController();
    void (saved ? warmUp(saved.sceneId, String(saved.flags["foster.set"] ?? 1)).then(() => warmUpMusic(saved)) : Promise.resolve()).then(() => { if (!leave.signal.aborted) void warmUpNewGame(leave.signal); });
    return () => leave.abort();
  }, [playing]);

  // Escape (o P) abre la pausa; con ella abierta, las teclas son de la capa de arriba.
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
    // Cada rutina apunta por dónde va antes de copiar la partida.
    runtime.emit({ type: "custom", name: SKY_SAVE });
    const playedMs = played();
    const result = slots.save(index, captureSnapshot(), { name, savedAt: Date.now(), playedMs, ...(preview ? { thumbnail: preview } : {}) });
    setSaved(slots.list());
    if (!result.ok) { setMessage({ text: "No se ha podido guardar: no queda sitio en este navegador. La partida anterior sigue ahí.", error: true }); return; }
    savedPlayed.current = playedMs;
    if (leaving) toTitle(); else setMessage({ text: `Partida ${slotNumber(index)} guardada.` });
  };
  const askSave = (index: number, name: string) => {
    const slot = slots.list()[index]!;
    if (slot.status === "empty") { write(index, name); return; }
    setQuestion({ title: `¿Sobrescribir la ${slotNumber(index)}?`, text: "La partida que había se perderá.", detail: slot.status === "saved" ? `${slot.info.name} · ${placeOf(slot.info.sceneId)} · ${date(slot.info.savedAt)}` : SLOT_TEXTS[slot.status],
      actions: [{ label: "Sobrescribir", primary: true, run: () => write(index, name) }] });
  };
  const askLoad = (index: number) => {
    if (stage !== "game" || !dirty()) { loadSlot(index); return; }
    setQuestion({ title: "¿Cargar otra partida?", text: "El progreso no guardado se perderá.", actions: [{ label: "Cargar", primary: true, run: () => { setQuestion(null); loadSlot(index); } }] });
  };
  const askTitle = () => {
    if (!dirty()) { toTitle(); return; }
    const last = slots.latest();
    setQuestion({ title: "¿Volver al menú principal?", text: "El progreso no guardado se perderá.", ...(last ? { detail: `Última partida guardada: ${placeOf(last.info.sceneId)} · ${ago(last.info.savedAt)}` } : {}),
      actions: [
        ...(canSave === true ? [{ label: "Guardar y volver", primary: true, run: () => { setQuestion(null); setLeaving(true); open("save"); } }] : []),
        { label: "Volver sin guardar", danger: true, run: toTitle },
      ] });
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
    // Al recuperar el control en cada sala nueva se apunta a dónde vuelve «Reintentar» tras una muerte.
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
        <BassGame key={session.id} {...GAME} content={content} resume={session.resume} playerCharacters={playerCharacters} playerVariants={FOSTER_VARIANTS} sceneAhead={bassAhead} onRuntime={onRuntime} onMenu={pause} wholeView={linc.open || linc.sheet !== null || linc.credits.length > 0} fullscreenRef={rootRef} />
      )}
      {stage === "intro" && (
        <div className={theme.intro}><div>
          <CutscenePlayer style={{ position: "absolute", inset: 0 }} sequence={intro as unknown as CutsceneSequence} onEnd={() => begin(new Map(), false, 0)} volumes={volumes} skipHint={<SkipHint />}
            renderSubtitle={(text, speaker) => (subtitles ? <Subtitle font={font} text={text} speaker={speaker} /> : null)} />
        </div></div>
      )}
      {(stage === "title" || stage === "death") && <Backdrop />}
      {/* Al saber si hay partidas se monta de nuevo: así empieza elegido «Continuar». */}
      {stage === "title" && (
        <MenuLayer key={String(saved !== null)} label="Menú principal" active={!top} dim={false} className={theme.title}>
          <h1>Beneath a<br />Steel Sky<small>Una aventura en Union City</small></h1>
          <MenuPanel title="Menú principal">
            <div className={menuStyles.stack}>
              {latest && <MenuButton primary detail={`${placeOf(latest.info.sceneId)} · ${duration(latest.info.playedMs)}`} onClick={() => loadSlot(latest.index)}>Continuar</MenuButton>}
              <MenuButton primary={saved !== null && !latest} onClick={newGame}>Nueva partida</MenuButton>
              <MenuButton disabled={!saved?.some((s) => s.status !== "empty")} onClick={() => open("load")}>Cargar partida</MenuButton>
              <MenuButton onClick={() => open("options")}>Opciones</MenuButton>
              <MenuButton onClick={() => open("credits")}>Créditos</MenuButton>
            </div>
          </MenuPanel>
          <footer>
            <p><span>Juego original</span> · Revolution Software<br /><span>Motor y adaptación web</span> · Daniel Martínez Sebastián</p>
            <nav><a href="/demos">← Demos</a><a href={PROJECT} target="_blank" rel="noreferrer">Ver proyecto ↗</a></nav>
          </footer>
        </MenuLayer>
      )}
      {stage === "death" && (
        <MenuLayer label="Foster ha muerto" active={!top}>
          <MenuPanel title="Foster ha muerto">
            <p className={theme.lead}>«Reintentar» vuelve al momento en que entraste en la sala.</p>
            <div className={menuStyles.stack}>
              <MenuButton primary onClick={retry}>Reintentar</MenuButton>
              <MenuButton disabled={!latest} onClick={() => open("load")}>Cargar partida</MenuButton>
              <MenuButton onClick={toTitle}>Menú principal</MenuButton>
            </div>
          </MenuPanel>
        </MenuLayer>
      )}
      {stage === "game" && paused && (
        <MenuLayer label="Pausa" active={!top} onBack={resume}>
          <MenuPanel title="Pausa">
            <div className={menuStyles.stack}>
              <MenuButton primary onClick={resume}>Reanudar</MenuButton>
              <MenuButton onClick={() => open("save")}>Guardar partida</MenuButton>
              <MenuButton disabled={!saved?.some((s) => s.status !== "empty")} onClick={() => open("load")}>Cargar partida</MenuButton>
              <MenuButton onClick={() => open("options")}>Opciones</MenuButton>
              <MenuButton onClick={() => open("help")}>Cómo se juega</MenuButton>
              <MenuButton onClick={() => open("credits")}>Créditos</MenuButton>
              <MenuButton onClick={askTitle}>Menú principal</MenuButton>
            </div>
          </MenuPanel>
        </MenuLayer>
      )}
      {layered && panels.map((panel, i) => (
        <MenuLayer key={i} label={panel} active={top === panel && i === panels.length - 1} onBack={back}>
          {(panel === "save" || panel === "load") && saved && (
            <SlotsPanel slots={saved} mode={panel} canSave={canSave} suggestion={placeOf(getSceneState().sceneId)} preview={preview} message={message} texts={SLOT_TEXTS}
              onMode={stage === "game" && !leaving ? (mode) => { setMessage(null); setPanels((all) => [...all.slice(0, -1), mode]); } : undefined}
              onSave={askSave} onLoad={askLoad} onBack={back} />
          )}
          {panel === "options" && <Options onBack={back} />}
          {panel === "help" && <Help onBack={back} onReplay={() => { resetHelp(); resume(); }} />}
          {panel === "credits" && <Credits onBack={back} onOriginal={() => open("original")} />}
          {panel === "original" && (
            <MenuPanel title="Créditos originales" size="medium" onClose={back} closeLabel="Volver" footer={<><span>Beneath a Steel Sky</span><MenuButton primary onClick={back}>Volver</MenuButton></>}>
              <dl className={theme.original}>{ORIGINAL_CREDITS.map(({ role, names }) => <div key={role}><dt>{role}</dt>{names && <dd>{names}</dd>}</div>)}</dl>
            </MenuPanel>
          )}
        </MenuLayer>
      ))}
      {question && <MenuLayer label={question.title} active onBack={() => setQuestion(null)}><MenuConfirm question={question} cancelLabel="Cancelar" onCancel={() => setQuestion(null)} /></MenuLayer>}
      <BassCursor />
    </div>
  );
}

/** Fondo del inicio: la pasarela original, con Foster y Joey en su sitio y a su escala. */
function Backdrop() {
  return (
    <div className={theme.backdrop} aria-hidden="true"><div>
      {/* eslint-disable @next/next/no-img-element */}
      <img alt="" src="/assets/demos/bass-opening/rooms/s0.png" />
      <img alt="" className={theme.foster} src="/assets/demos/bass-ref/foster/foster_0001.png" />
      <img alt="" className={theme.joey} src="/assets/demos/bass-ref/actors/joey/down_001.png" />
      {/* eslint-enable @next/next/no-img-element */}
    </div></div>
  );
}

const MOUSE_HELP = [
  "Clic izquierdo: andar o mirar.", "Clic derecho: usar o hablar.", "Las flechas también andan. Empuja hacia una puerta y la cruzas.",
  "Objetos: arriba del todo o en su botón. Clic para coger uno y otro clic donde quieras usarlo.", "Clic derecho con un objeto en la mano: soltarlo.",
  "Llenar: el juego ocupa la ventana y se arrastra con el ratón.", "H: mostrar u ocultar la interfaz. Escape: pausa.",
];
/** Cómo se juega, con la letra del juego. En el móvil son los mismos avisos que salen al jugar, y se pueden repetir. */
function Help({ onBack, onReplay }: { onBack: () => void; onReplay: () => void }) {
  const [touch] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  return (
    <MenuPanel title="Cómo se juega" size="medium" onClose={onBack} closeLabel="Volver"
      footer={<>{touch ? <MenuButton onClick={onReplay}>Repetir avisos</MenuButton> : <span />}<MenuButton primary onClick={onBack}>Volver</MenuButton></>}>
      <ul className={theme.help}>{(touch ? [HELP.touch, HELP.use, HELP.stick, HELP.move, HELP.names, HELP.bag, HELP.held, HELP.terminal] : MOUSE_HELP).map((text) => <li key={text}><BassLabel text={text} maxWidth={230} /></li>)}</ul>
    </MenuPanel>
  );
}

function Options({ onBack }: { onBack: () => void }) {
  const [tab, setTab] = useState("sound");
  const audio = useBassAudio(), { subtitles, largeText, bareView, fillView } = useBassPreferences();
  const [desktop] = useState(() => !window.matchMedia("(pointer: coarse)").matches);
  const test = () => { const sound = new Audio(TEST_SOUND); sound.volume = bassAudioSettings.getEffectiveVolume("sfx"); void sound.play().catch(() => undefined); };
  return (
    <MenuPanel title="Opciones" size="wide" onClose={onBack} closeLabel="Volver"
      footer={<><MenuButton onClick={resetBassSettings}>Restablecer</MenuButton><MenuButton primary onClick={onBack}>Listo</MenuButton></>}>
      <MenuTabs tabs={[{ id: "sound", label: "Sonido" }, { id: "text", label: "Idioma" }]} value={tab} onChange={setTab} />
      <div className={menuStyles.sections}>
        <MenuSection title="Sonido" active={tab === "sound"}>
          <MenuSlider label="Volumen general" value={audio.masterVolume} onChange={bassAudioSettings.setMasterVolume} />
          <MenuSlider label="Música" value={audio.musicVolume} onChange={bassAudioSettings.setMusicVolume} />
          <MenuSlider label="Efectos" value={audio.sfxVolume} onChange={bassAudioSettings.setSfxVolume} />
          <MenuSlider label="Voces" value={audio.voiceVolume ?? 1} onChange={bassAudioSettings.setVoiceVolume} />
          <MenuToggle label="Silenciar todo" value={audio.masterMuted} onChange={bassAudioSettings.setMasterMuted} />
          <MenuButton onClick={test} disabled={audio.masterMuted}>Probar sonido</MenuButton>
        </MenuSection>
        <MenuSection title="Idioma y texto" active={tab === "text"}>
          <MenuChoice label="Idioma de textos" options={[{ id: "es", label: "Español" }]} value="es" />
          <MenuChoice label="Idioma de voces" note="Solo en la introducción" options={[{ id: "en", label: "English" }]} value="en" />
          <MenuToggle label="Subtítulos de las voces" value={subtitles} onChange={(value) => setBassPreferences({ subtitles: value })} />
          <MenuChoice label="Tamaño del texto" options={[{ id: "normal", label: "Normal" }, { id: "large", label: "Grande" }]} value={largeText ? "large" : "normal"} onChange={(id) => setBassPreferences({ largeText: id === "large" })} />
          {desktop && <MenuChoice label="Encuadre" options={[{ id: "room", label: "Sala entera" }, { id: "fill", label: "Llenar" }]} value={fillView ? "fill" : "room"} onChange={(id) => setBassPreferences({ fillView: id === "fill" })} />}
          {desktop && <MenuToggle label="Marco y barra (tecla H)" value={!bareView} onChange={(value) => setBassPreferences({ bareView: !value })} />}
          <p className={theme.lead}>Los ajustes se conservan en este navegador.</p>
        </MenuSection>
      </div>
    </MenuPanel>
  );
}

function Credits({ onBack, onOriginal }: { onBack: () => void; onOriginal: () => void }) {
  return (
    <MenuPanel title="Créditos" size="wide" onClose={onBack} closeLabel="Volver" footer={<><span>pointclick-engine</span><MenuButton onClick={onBack}>Volver</MenuButton></>}>
      <div className={theme.credits}>
        <section>
          <h3>Juego original</h3>
          <strong>Beneath a Steel Sky</strong>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="Revolution" src="/assets/demos/bass-opening/intro/screen-01.png" />
          <p>Revolution Software<br /><span>En colaboración con Dave Gibbons</span></p>
          <MenuButton onClick={onOriginal}>Ver créditos originales</MenuButton>
        </section>
        <section>
          <h3>Motor y adaptación web</h3>
          <strong>Point &amp; Click Game Engine</strong>
          <p><span>Creado por</span><br />Daniel Martínez Sebastián</p>
          <p><span>Motor de aventuras 2D / 2.5D</span></p>
          <a className={menuStyles.button} data-primary data-autofocus href={PROJECT} target="_blank" rel="noreferrer">Ver proyecto en GitHub ↗</a>
        </section>
      </div>
    </MenuPanel>
  );
}
