"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { useThree } from "@react-three/fiber";
import { NoToneMapping, type Material } from "three";
import { createGameRuntime, getPauseState, resetGameState, useDialogStore, useInputLockStore, useInventoryStateStore, useWorldStateStore, useSceneAnimationStore, useSceneStore, useNpcMotionStore, type GameRuntime, type GameRuleConfig } from "@pointclick-engine/engine-core";
import type { CharacterDefinition, SceneAhead } from "@pointclick-engine/engine-renderer-r3f";
import { clampPixelWindow, GameViewportView, pixelWindowLayout, pixelWindowOffset, pixelWindowZoom, useGameViewportController, useTouchMouseButtons, type DialogueChoicesProps, type PinchStep } from "@pointclick-engine/engine-renderer-r3f";
import { BASS_CONTENT, BASS_RULES, BASS_START } from "../../../demo-content/bass-ref";
import own from "./bassRef.module.css";
import {
  BassChoices, BassOverlay, BassSpeech, BassVerbs, clearBassPointer, playerNative, playerNativeHeight, setBassLayout, setBassMagnifier, setBassTouch, setBassView,
  releaseBassItem, resetBassSession, setBassPixel, speakerFocus, toggleBassMenu, useBassButtons, useBassPointer,
} from "./bassUi";
import { BassHelp } from "./BassHelp";
import { doneHelp } from "./helpTips";
import { BassLabel } from "./BassLabel";
import { bassAudioSettings, loadBassSettings, setBassPreferences, useBassAudio, useBassPreferences } from "./bassSettings";
import { BASS_CHARACTERS, FOSTER } from "./characters";
import { WebAudioAdapter } from "../../lib/platform-web-audio";
import { useMobileInputStore } from "../../store/mobileInputStore";

const BASS_AUDIO = { defaults: { transitionSoundUrl: "/assets/demos/bass-ref/sfx/section-3-6.wav" }, items: {}, transitions: {}, settingsStore: bassAudioSettings };

// Joystick táctil: solo en cliente (nipplejs necesita `window`) y solo se muestra con puntero táctil.
const Joystick = dynamic(() => import("../../components/Joystick"), { ssr: false });

/** Pantalla nativa: 320 columnas y 192 filas de sala. Las 8 negras que el original tiene debajo no se enseñan. */
const NATIVE_W = 320, ROOM_ROWS = 192;
/** Seguimiento: suavizado (s), zona muerta (fracción de lo visible) y espera tras arrastrar la vista (ms). */
const FOLLOW_SMOOTHING = 0.25;
const DEAD_ZONE = 0.12;
const PAN_HOLD_MS = 3000;
/** Móvil: los textos, a la mitad de los píxeles del juego (con la pantalla tan ampliada, ocupaban demasiado). */
const MOBILE_TEXT_SCALE = 0.5;
/** Texto grande (ajustes): cuánto crece. */
const LARGE_TEXT = 1.5;
/** Lo que dura la pista de la lupa al activarla (ms). */
const HINT_MS = 2500;
/** Lo más que acerca el pellizco, respecto a cubrir la pantalla. */
const MAX_ZOOM = 3;

/**
 * Colores de paleta tal cual: R3F pone tone mapping ACES por defecto, que sube contraste y saturación. Sin él, cada
 * píxel sale con el color exacto de la paleta VGA. Recompila los materiales ya creados.
 */
function FlatColors() {
  const { gl, scene } = useThree();
  useEffect(() => {
    // Three.js configura su renderer de forma imperativa, fuera del estado de React.
    // eslint-disable-next-line react-hooks/immutability
    gl.toneMapping = NoToneMapping;
    scene.traverse((object) => {
      const material = (object as { material?: Material | Material[] }).material;
      for (const m of Array.isArray(material) ? material : material ? [material] : []) m.needsUpdate = true;
    });
  }, [gl, scene]);
  return null;
}

interface ViewportProps { layer?: ReactNode; runtime: GameRuntime; port: WebAudioAdapter; dpr: number; start: string; rules: GameRuleConfig[]; characters: Record<string, CharacterDefinition>; playerCharacters?: Record<string, CharacterDefinition>; playerVariants?: Record<string, readonly CharacterDefinition[]>; sceneAhead?: (sceneId: string) => SceneAhead }

/** Diagnóstico del recorrido, sin repintar React en cada paso ni alterar la imagen del juego. */
function PlayerStatus({ runtime }: { runtime: GameRuntime }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Guiones en curso por cola y animaciones pendientes: lo que retiene un bloqueo de entrada.
    const scripts = new Map<number, string>();
    const events: string[] = [];
    const record = (e: { type: string }) => { events.push(JSON.stringify(e).slice(0, 140)); events.splice(0, events.length - 20); update(); };
    const update = () => {
      const state = useSceneStore.getState();
      ref.current?.setAttribute("data-player", playerNative().join(","));
      ref.current?.setAttribute("data-walking", String(Boolean(state.playerWalkingState?.isActive)));
      ref.current?.setAttribute("data-height", String(playerNativeHeight()));
      ref.current?.setAttribute("data-npcs", JSON.stringify(state.npcPositions));
      ref.current?.setAttribute("data-npc-motion", JSON.stringify(useNpcMotionStore.getState().actors));
      ref.current?.setAttribute("data-flags", JSON.stringify(useWorldStateStore.getState().flags));
      ref.current?.setAttribute("data-scripts", JSON.stringify([...scripts.values()]));
      ref.current?.setAttribute("data-events", JSON.stringify(events));
      ref.current?.setAttribute("data-requests", JSON.stringify(useSceneAnimationStore.getState().requests));
      ref.current?.setAttribute("data-inventory", JSON.stringify(useInventoryStateStore.getState().slots.flatMap((slot) => slot ? [slot.id] : [])));
    };
    update();
    const offs = [useSceneStore.subscribe(update), useWorldStateStore.subscribe(update), useInventoryStateStore.subscribe(update), useSceneAnimationStore.subscribe(update), useNpcMotionStore.subscribe(update),
      runtime.on("script:started", (e) => { scripts.set(e.id, e.lane ?? ""); update(); }),
      runtime.on("script:finished", (e) => { scripts.delete(e.id); update(); }),
      ...(["hotspot:interacted", "input:lockChanged", "dialogue:started", "dialogue:ended", "player:walkStarted", "player:walkCompleted", "player:walkAborted", "scene:changed"] as const).map((type) => runtime.on(type, record))];
    return () => offs.forEach((off) => off());
  }, [runtime]);
  return <div hidden ref={ref} data-testid="bass-player" />;
}

function Viewport({ layer, runtime, port, dpr, start, rules, characters, playerCharacters, playerVariants, sceneAhead }: ViewportProps) {
  const Choices = useCallback((props: DialogueChoicesProps) => <BassChoices {...props} rules={rules} />, [rules]);
  const controller = useGameViewportController({ runtime, initialSceneId: start, holdFrame: true, audio: { ...BASS_AUDIO, port } });
  const locked = useInputLockStore((s) => s.inputLocked);
  const speechKey = useDialogStore((s) => s.key);
  const animating = useSceneAnimationStore((s) => Object.values(s.requests).some((r) => !r.done));
  const npcWalks = useSceneAnimationStore((s) => Object.entries(s.walks).filter(([, walk]) => !walk.done).map(([id]) => id).join(","));
  return (
    // El canvas se pinta a 1600x1152 píxeles de dispositivo exactos: su dpr es el real, sin el tope de 2 de R3F.
    <GameViewportView controller={controller} layout="container" curtainColor="#000" dpr={dpr} character={playerCharacters?.[controller.sceneId] ?? FOSTER} characters={characters} playerVariants={playerVariants} sceneAhead={sceneAhead} canvasChildren={<FlatColors />}
      spriteRuntimeProps={{ getMobileInput: useMobileInputStore.getState }}
      speechBubble={BassSpeech} verbMenu={BassVerbs} dialogueChoices={Choices} overlay={<>
        <div hidden data-testid="bass-status" data-scene={controller.sceneId} data-speech={controller.speechVisible ? "on" : "off"}
          data-locked={locked} data-animating={animating} data-character={playerCharacters?.[controller.sceneId]?.id ?? FOSTER.id}
          data-speech-key={speechKey} data-speaker={controller.speechSpeaker} data-npc-walks={npcWalks} />
        <PlayerStatus runtime={runtime} />
        <BassOverlay rules={rules} />
        {layer}
      </>} />
  );
}

/** `matchMedia` como estado (falso en el servidor). */
function useMedia(query: string) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener("change", update);
    return () => list.removeEventListener("change", update);
  }, [query]);
  return matches;
}

/** Botón del kit: placa con su símbolo, ámbar cuando está activo; en la barra de escritorio, también con `text`. */
function KitButton({ icon, label, text, pressed, onClick, minor }: { /** De uso ocasional: en el móvil, más pequeño. */ minor?: boolean; icon?: string; label: string; text: string; pressed?: boolean; onClick: () => void }) {
  return (
    // No se queda con el foco del ratón: la barra espaciadora o Intro no deben repetirlo mientras se juega.
    <button type="button" className={own.kitButton} data-minor={minor || undefined} aria-label={label} title={label} aria-pressed={pressed} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {icon && <img alt="" src={`/assets/demos/bass/ui/glyph-${icon}.webp`} />}
      <span data-always={icon ? undefined : true}>{text}</span>
    </button>
  );
}

/** Contenido de un juego montado sobre la interfaz de BASS (escenas, objetos y reglas, como `createGameRuntime`). */
export interface BassGameProps {
  content: Omit<Parameters<typeof createGameRuntime>[0], "rules">;
  rules: GameRuleConfig[];
  start: string;
  characters?: Record<string, CharacterDefinition>;
  /** Versión del protagonista de cada sala (BASS alterna entre Foster grande y pequeño). */
  playerCharacters?: Record<string, CharacterDefinition>;
  /** Todos los que puede llegar a usar en cada sala, para cambiar de uno a otro sin que parpadee. */
  playerVariants?: Record<string, readonly CharacterDefinition[]>;
  /** Salas y sonidos que lanzan las rutinas del juego desde cada sala, para tenerlos listos. */
  sceneAhead?: (sceneId: string) => SceneAhead;
  title: string;
  blurb: string;
  /** Recibe el runtime de la sesión (para escuchar sus eventos); devuelve la limpieza, si hace falta. */
  onRuntime?: (runtime: GameRuntime) => void | (() => void);
  /** Capa propia sobre el juego (un terminal, un mapa), en el mismo encuadre. */
  layer?: ReactNode;
  /** Empieza cargando la partida guardada en `content.storage` en vez de la sala inicial. */
  resume?: boolean;
  /** Abre el menú de la partida: añade su botón y quita la cabecera de la página (título y enlaces están en ese menú). */
  onMenu?: () => void;
  /** Hay algo que ocupa la pantalla entera (un terminal, una ficha): se enseña sin recortar y la cámara no sigue a nadie. */
  wholeView?: boolean;
  /** Elemento que pasa a pantalla completa, si el juego vive dentro de otro que también debe verse (sus menús). */
  fullscreenRef?: RefObject<HTMLElement | null>;
}

/** Referencia de Anchor y Travelco. */
export default function BassRef() {
  return (
    <BassGame content={BASS_CONTENT} rules={BASS_RULES} start={BASS_START} characters={BASS_CHARACTERS}
      title="Referencia · Beneath a Steel Sky"
      blurb="Salas, Foster e interfaz del freeware original (© Revolution Software, redistribuible según su licencia). Clic izquierdo mira, derecho usa; el inventario, arriba." />
  );
}

/**
 * Un juego con la interfaz de BASS: escenario de pixel art, cámara que sigue a Foster en el móvil, toques como botones
 * del ratón, barra de objetos, lupa, silencio y pantalla completa.
 */
export function BassGame({ content, rules, start, characters = BASS_CHARACTERS, playerCharacters, playerVariants, sceneAhead, title, blurb, onRuntime, resume = false, layer, onMenu, wholeView = false, fullscreenRef }: BassGameProps) {
  const [session, setSession] = useState<{ runtime: GameRuntime; port: WebAudioAdapter } | null>(null);
  const [dpr, setDpr] = useState(1);
  const pointer = useBassPointer();
  // Silenciar: junto a los objetos en el móvil y en la cabecera con ratón.
  const muted = useBassAudio().masterMuted;
  const toggleMuted = () => bassAudioSettings.setMasterMuted(!muted);
  const { largeText, bareView, fillView } = useBassPreferences();
  useEffect(loadBassSettings, []);
  // En un móvil, el juego ocupa toda la pantalla (ancho y alto) y la vista sigue a Foster; con ratón, la sala entera
  // o, si se elige, lo mismo que en el móvil.
  const mobile = useMedia("(pointer: coarse)");
  const cover = mobile || fillView;
  const [zoom, setZoom] = useState(1);
  // La sala mide 1600x1152 píxeles de dispositivo; se escala de forma uniforme.
  const box = { w: 1600 / dpr, h: (ROOM_ROWS * 6) / dpr };
  const pageRef = useRef<HTMLElement>(null);
  const fitRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState<[number, number]>([0, 0]);
  const [fullscreen, setFullscreen] = useState(false);
  const layout = cover ? pixelWindowZoom([box.w, box.h], available, mobile ? zoom : wholeView ? 0 : 1) : pixelWindowLayout([box.w, box.h], available, 0);
  const { scale } = layout;
  // Lo visible y el desplazamiento, en píxeles nativos.
  const viewNative: [number, number] = [(layout.viewWidth / box.w) * NATIVE_W, (layout.viewHeight / box.h) * ROOM_ROWS];
  /** Píxeles de pantalla por píxel nativo (columna, fila). */
  const pxPerNative: [number, number] = [(5 / dpr) * scale, (6 / dpr) * scale];
  const camera = useRef({ x: -1, y: -1, pannedUntil: 0 });

  // Arrastrar con el dedo mueve la vista; a los pocos segundos vuelve a Foster.
  const onDrag = useCallback((dx: number, dy: number) => {
    const c = camera.current;
    c.x = clampPixelWindow(c.x - dx / pxPerNative[0], viewNative[0], NATIVE_W);
    c.y = clampPixelWindow(c.y - dy / pxPerNative[1], viewNative[1], ROOM_ROWS);
    c.pannedUntil = performance.now() + PAN_HOLD_MS;
    doneHelp("move");
  }, [pxPerNative[0], pxPerNative[1], viewNative[0], viewNative[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  // Pellizco: acerca o aleja la cámara del juego sin que se mueva lo que hay entre los dedos. Todo sale de `zoomRef`,
  // porque pueden llegar varios pasos entre dos pintados.
  const zoomRef = useRef(1);
  const onPinch = useCallback(({ scale: step, x, y, dx, dy }: PinchStep) => {
    const el = fitRef.current, c = camera.current;
    if (!el) return;
    const rect = el.getBoundingClientRect(), frame: [number, number] = [1600 / dpr, (ROOM_ROWS * 6) / dpr], space: [number, number] = [rect.width, rect.height];
    const view = (factor: number) => {
      const l = pixelWindowZoom(frame, space, factor), px = (5 / dpr) * l.scale, py = (6 / dpr) * l.scale;
      return { px, py, left: rect.left + (space[0] - l.viewWidth * l.scale) / 2, top: rect.top + (space[1] - l.viewHeight * l.scale) / 2, w: (l.viewWidth / frame[0]) * NATIVE_W, h: (l.viewHeight / frame[1]) * ROOM_ROWS };
    };
    const smallest = pixelWindowLayout(frame, space, 0).scale / pixelWindowLayout(frame, space, 1).scale;
    const before = view(zoomRef.current), next = Math.min(MAX_ZOOM, Math.max(smallest, zoomRef.current * step)), after = view(next);
    const nativeX = c.x + (x - dx - before.left) / before.px, nativeY = c.y + (y - dy - before.top) / before.py;
    c.x = clampPixelWindow(nativeX - (x - after.left) / after.px, after.w, NATIVE_W);
    c.y = clampPixelWindow(nativeY - (y - after.top) / after.py, after.h, ROOM_ROWS);
    c.pannedUntil = performance.now() + PAN_HOLD_MS;
    zoomRef.current = next;
    setZoom(next);
    doneHelp("move");
  }, [dpr]);
  // Con algo a pantalla completa se aleja hasta verlo entero, y al cerrarlo vuelve al zoom que hubiera.
  const wholeRef = useRef(wholeView);
  useEffect(() => {
    wholeRef.current = wholeView;
    if (!wholeView) return;
    const before = zoomRef.current, el = fitRef.current, frame: [number, number] = [1600, ROOM_ROWS * 6];
    const space: [number, number] = [el?.clientWidth ?? 0, el?.clientHeight ?? 0], fill = pixelWindowLayout(frame, space, 1).scale;
    const show = (factor: number) => { zoomRef.current = factor; setZoom(factor); };
    if (fill > 0) show(pixelWindowLayout(frame, space, 0).scale / fill);
    return () => show(before);
  }, [wholeView]);
  // Táctil: toque = clic izquierdo (mirar); pulsación larga o dos dedos = derecho (usar); arrastre = mover la vista.
  // Lupa: con ella activa, cada toque (o el dedo al moverse) solo apunta y enseña el nombre de lo que hay debajo.
  const { magnifier, menuOpen, held } = useBassButtons();
  const phrases = useMemo(() => new Map(rules.map((rule) => [rule.key, rule.phrases[0] ?? rule.key])), [rules]);
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(false), HINT_MS);
    return () => clearTimeout(timer);
  }, [hint]);
  const buttons = useTouchMouseButtons(fitRef, { enabled: cover, onDrag, onPinch: mobile ? onPinch : undefined, mouse: !mobile, hover: mobile && magnifier });
  // En el móvil, texto reducido.
  useEffect(() => {
    setBassLayout((mobile ? MOBILE_TEXT_SCALE : 1) * (largeText ? LARGE_TEXT : 1));
  }, [mobile, largeText]);

  useEffect(() => {
    const el = fitRef.current;
    if (!el) return;
    // El hueco sin su relleno, que es lo que ocupan el marco y la barra.
    const observer = new ResizeObserver(([entry]) => setAvailable([entry!.contentRect.width, entry!.contentRect.height]));
    observer.observe(el);
    const onFullscreen = () => setFullscreen(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => { observer.disconnect(); document.removeEventListener("fullscreenchange", onFullscreen); };
  }, []);
  useEffect(() => { if (pxPerNative[0] > 0) setBassPixel([pxPerNative[0], pxPerNative[1]]); }, [pxPerNative[0], pxPerNative[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => setBassPixel(null), []);

  // Escritorio: H quita y pone todo lo nuestro (marco, barra y avisos). El juego y su interfaz original siguen igual.
  const toggleBareView = useCallback(() => setBassPreferences({ bareView: !bareView }), [bareView]);
  useEffect(() => {
    if (mobile) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "h" || e.repeat || e.ctrlKey || e.altKey || e.metaKey || getPauseState().paused) return;
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]")) return;
      toggleBareView();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobile, toggleBareView]);
  // El marco es para la sala entera; llenando la ventana, los controles van sueltos sobre el juego.
  const framed = !mobile && !bareView && !fillView;
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    // La página entera: el juego y sus controles.
    else void (fullscreenRef ?? pageRef).current?.requestFullscreen();
  };

  // Cámara: sigue a Foster o, mientras habla alguien, a quien habla; tras arrastrar, se queda quieta un rato y
  // vuelve. Se desplaza a píxeles nativos enteros, así la rejilla de píxeles no se descuadra.
  useEffect(() => {
    let frame = 0, last = performance.now(), scene = "";
    const [vw, vh] = viewNative;
    // Hueco aún sin medir: nada que seguir (la ventana saltará a su sitio en cuanto lo esté).
    if (!(scale > 0)) return;
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const c = camera.current;
      // Mientras carga la sala nueva se ve quieta la anterior: la cámara la espera donde estaba.
      if (scene && screenRef.current?.querySelector<HTMLElement>("[data-curtain]")?.style.opacity === "1") { frame = requestAnimationFrame(tick); return; }
      const sceneId = useSceneStore.getState().sceneId;
      const speaker = speakerFocus();
      const [tx, ty] = speaker ?? playerNative();
      const jump = c.x < 0 || sceneId !== scene;
      scene = sceneId;
      if (jump || (!wholeRef.current && (speaker || now >= c.pannedUntil))) {
        const targetX = pixelWindowOffset(tx, vw, NATIVE_W, Math.max(0, c.x), vw * DEAD_ZONE);
        const targetY = pixelWindowOffset(ty, vh, ROOM_ROWS, Math.max(0, c.y), vh * DEAD_ZONE);
        // Al cambiar de sala (o al empezar), la ventana salta a su sitio.
        const k = jump ? 1 : 1 - Math.exp(-dt / FOLLOW_SMOOTHING);
        c.x = jump ? targetX : c.x + (targetX - c.x) * k;
        c.y = jump ? targetY : c.y + (targetY - c.y) * k;
        if (jump || speaker) c.pannedUntil = 0;
      }
      c.x = clampPixelWindow(c.x, vw, NATIVE_W);
      c.y = clampPixelWindow(c.y, vh, ROOM_ROWS);
      const x = Math.round(c.x), y = Math.round(c.y);
      if (screenRef.current) screenRef.current.style.transform = `translate(${-x * pxPerNative[0]}px, ${-y * pxPerNative[1]}px) scale(${scale})`;
      setBassView([x, y, vw, vh]);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [viewNative[0], viewNative[1], scale, pxPerNative[0], pxPerNative[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  // Táctil o ratón: sin cursor con el dedo, y la etiqueta del toque se borra al rato.
  useEffect(() => {
    let timer = 0;
    const onDown = (e: PointerEvent) => {
      if (!e.isTrusted) return;
      setBassTouch(e.pointerType === "touch");
      window.clearTimeout(timer);
    };
    const onUp = (e: PointerEvent) => {
      // Con la lupa, el nombre se queda un poco más, para leerlo.
      if (e.isTrusted && e.pointerType === "touch") timer = window.setTimeout(clearBassPointer, 2500);
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointerup", onUp, true);
    return () => { window.clearTimeout(timer); window.removeEventListener("pointerdown", onDown, true); window.removeEventListener("pointerup", onUp, true); };
  }, []);

  useEffect(() => {
    const update = () => setDpr(window.devicePixelRatio || 1);
    update();
    const query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    resetGameState();
    resetBassSession();
    useDialogStore.getState().dismiss();
    const created = createGameRuntime({ ...content, rules });
    const cleanup = onRuntime?.(created);
    // Una nueva sesión empieza en su sala inicial, también después del final o al cambiar de demo.
    created.executeCommand(resume ? { type: "game:load" } : { type: "scene:set", sceneId: start });
    // Audio propio de esta sesión: al salir de la demo se detienen música, efectos y peticiones pendientes.
    const port = new WebAudioAdapter();
    let active = true;
    queueMicrotask(() => { if (active) setSession({ runtime: created, port }); });
    return () => { active = false; if (typeof cleanup === "function") cleanup(); created.dispose(); port.dispose(); resetGameState(); };
    // El contenido se fija al montar: cambiarlo es montar otro juego.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Objetos (la barra del juego), lupa, sonido y menú. Con ratón no hace falta lupa: el puntero ya enseña los nombres.
  const controls = (<>
    <KitButton icon="inventory" label="Objetos" text="Objetos" pressed={menuOpen} onClick={toggleBassMenu} />
    {mobile && <KitButton icon="explore" label="Explorar: tocar solo para ver nombres" text="Explorar" pressed={magnifier} onClick={() => { setBassMagnifier(!magnifier); setHint(!magnifier); }} />}
    <KitButton icon={muted ? "sound-off" : "sound-on"} label={muted ? "Activar el sonido" : "Silenciar el sonido"} text="Sonido" minor onClick={toggleMuted} />
    {onMenu && <KitButton icon="pause" label="Pausa" text="Pausa" minor onClick={onMenu} />}
  </>);
  const fullscreenButton = <KitButton icon="fullscreen" label={fullscreen ? "Salir de pantalla completa" : "Pantalla completa"} text="Pantalla completa" minor onClick={toggleFullscreen} />;
  const desktopButtons = (<>
    <KitButton label={fillView ? "Ver la sala entera" : "Llenar la ventana: la cámara sigue a Foster y se arrastra con el ratón"} text={fillView ? "Sala entera" : "Llenar"} onClick={() => setBassPreferences({ fillView: !fillView })} />
    <KitButton label="Ocultar la interfaz (H la recupera)" text="Ocultar (H)" onClick={toggleBareView} />
  </>);
  const heldChip = held && (
    <div className={own.held}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img alt="" src={held.icon} />
      <BassLabel text={phrases.get(held.name) ?? held.name} maxWidth={90} />
      <button type="button" aria-label="Soltar el objeto" onClick={releaseBassItem} />
    </div>
  );

  return (
    <main ref={pageRef} className={own.page} data-mobile={mobile || undefined} data-framed={framed || undefined}>
      {!mobile && !bareView && !onMenu && (
        <header className={own.bar}>
          <a href="/demos">← Demos</a>
          <h1>{title}</h1>
          <p>{blurb}</p>
        </header>
      )}
      <div className={own.body}>
        <div ref={fitRef} className={own.fit}>
          {/* La ventana mide lo que el juego; el marco y la barra salen de ella hacia fuera, sin tapar nada. */}
          <div className={own.window} style={{ width: layout.viewWidth * scale, height: layout.viewHeight * scale }}>
          {framed && (
            <div className={own.chrome} data-testid="bass-chrome">
              <p className={own.chromeTitle}>Beneath a Steel Sky</p>
              <div className={own.dock} role="toolbar" aria-label="Controles">
                {controls}
                {fullscreenButton}
                {desktopButtons}
                {heldChip}
              </div>
            </div>
          )}
          <div className={own.frame}>
            <div ref={screenRef} className={own.screen} data-game-cursor style={{ "--dpr": dpr, transform: `scale(${scale})` } as React.CSSProperties} {...pointer}>
              <section className={own.stage} data-testid="bass-ref">
                {session && <Viewport layer={layer} runtime={session.runtime} port={session.port} dpr={dpr} start={start} rules={rules} characters={characters} playerCharacters={playerCharacters} playerVariants={playerVariants} sceneAhead={sceneAhead} />}
              </section>
            </div>
          </div>
          </div>
        </div>
        {fillView && !mobile && !bareView && <div className={own.floating} role="toolbar" aria-label="Controles" data-testid="bass-floating">{controls}{fullscreenButton}{desktopButtons}{heldChip}</div>}
        {mobile && <BassHelp top={menuOpen ? Math.round(26 * pxPerNative[1]) : 0} />}
        {mobile && hint && magnifier && <p className={own.hint} role="status"><BassLabel text="Toca para ver nombres" /></p>}
        {/* Móvil, abajo a la izquierda (el joystick va a la derecha): objetos y lupa, los que más se usan, al alcance del
            pulgar; pausa, sonido y pantalla completa, encima y más pequeños. */}
        {mobile && <div className={own.corner}>{heldChip}<div className={own.thumbButtons}>{controls}{fullscreenButton}</div></div>}
      </div>
      {buttons.press && (
        // Pulsación larga: el anillo se completa al convertirse en «usar».
        <div className={own.press} style={{ left: buttons.press.x, top: buttons.press.y, animationDuration: `${buttons.press.longPressMs}ms` }} />
      )}
      <div className={own.joystick}><Joystick floating={false} centered /></div>
    </main>
  );
}
