"use client";
import { MenuButton, MenuLayer, MenuPanel, MenuSelect, MenuSlider, MenuToggle, menuStyles } from "../../components/game-menu/GameMenu";
import { frameChoices, PANORAMIC } from "../../components/monitor/monitors";
import { ScreenSettings } from "../../components/screen-effect/ScreenEffect";
import type { Lang } from "../../../demo-content/last-light/texts";
import { BEFORE_THE_MONITOR, type Presentation } from "./presentation";
import EndingSea, { useEnding } from "./EndingSea";
import RobotTitle from "./RobotTitle";
import TitleRain from "./TitleRain";
import TitleSea from "./TitleSea";
import own from "./lastLight.module.css";

/** Before the menu of the end, one after another: what for, who, and something about it. */
const CREDITS = {
  es: [["Una aventura de", "Daniel Martínez Sebastián"], ["Hecha con", "Point & Click Game Engine", "El motor de aventuras gráficas creado por Daniel Martínez Sebastián"]],
  en: [["An adventure by", "Daniel Martínez Sebastián"], ["Made with", "Point & Click Game Engine", "The engine for point and click adventures created by Daniel Martínez Sebastián"]],
} satisfies Record<Lang, string[][]>;

export const MENU_WORDS = {
  es: { menu: "Menú principal", options: "Opciones", credits: "Créditos", back: "Volver", language: "Idioma", sound: "Sonido", names: "Mostrar nombres de los objetos", full: "Pantalla completa", kept: "Los ajustes se conservan en este navegador.", frameHelp: "Con la rueda del ratón te alejas del monitor o te acercas, hasta que la imagen ocupa toda la ventana. En móvil siempre la ocupa.", short: "UNA AVENTURA EN LA TORMENTA", engine: "Motor y aventura", project: "Ver proyecto", how: "Cómo se juega", made: "Creado por Daniel Martínez Sebastián", help: "Toca o haz clic para caminar y usar los objetos. El robot se acerca antes de actuar. Las flechas también lo mueven. En Opciones puedes mostrar los nombres de las cosas.", helpPhone: "En el móvil, el mando de la derecha lo mueve. Arrastra para mirar alrededor y pellizca para acercarte.", controls: "Mandos", carried: "Lo que llevas", walk: "Caminar", leave: "Salir al título", lesson: "Estás jugando en un monitor antiguo. Gira la rueda del ratón para alejarte y verlo, o para volver a acercarte." },
  en: { menu: "Main menu", options: "Options", credits: "Credits", back: "Back", language: "Language", sound: "Sound", names: "Show object names", full: "Full screen", kept: "Settings are kept in this browser.", frameHelp: "The mouse wheel steps back from the monitor or comes closer, until the picture fills the window. On phones it always does.", short: "AN ADVENTURE IN THE STORM", engine: "Engine and adventure", project: "View project", how: "How to play", made: "Created by Daniel Martínez Sebastián", help: "Tap or click to walk and use objects. The robot approaches before acting. Arrow keys move it too. Options can show the names of things.", helpPhone: "On a phone, the stick on the right moves it. Drag to look around, and pinch to get closer.", controls: "Controls", carried: "What you carry", walk: "Walk", leave: "Leave to the title", lesson: "You are playing on an old monitor. Turn the mouse wheel to step back and see it, or to come closer again." },
};
type TitleWords = { title: string; lead: string; play: string; again: string; end: string; thanks: string; credits: string; lab: string; hint: string };
export type MenuPanelId = "options" | "credits" | "help";

export function TitleMenu({ lang, texts: t, over, panel, still, onStart, onPanel }: {
  lang: Lang; texts: TitleWords; over: boolean; panel: MenuPanelId | null; still: boolean; onStart: () => void; onPanel: (panel: MenuPanelId) => void;
}) {
  const words = MENU_WORDS[lang], paused = still || panel !== null, stage = useEnding(over, still, CREDITS[lang].length), waiting = stage !== "menu", credit = typeof stage === "number" ? CREDITS[lang][stage] : undefined;
  return <>
    {over ? <EndingSea film={stage === "film"} still={paused} /> : <>
      <TitleSea still={paused} />
      <RobotTitle still={paused} />
      {/* Close to the camera, in both corners: before the robot, whose legs end behind them. */}
      <div className={own.titleRocks} aria-hidden="true"><i /><i /></div>
    </>}
    <TitleRain still={paused} />
    {credit && <div key={stage} className={own.credit} role="status" data-testid="last-light-credit"><p>{credit[0]}</p><h2>{credit[1]}</h2>{credit[2] && <p>{credit[2]}</p>}</div>}
    <MenuLayer label={words.menu} active={!panel && !waiting} dim={false} className={`${own.titleMenu}${over ? ` ${own.ending}` : ""}${waiting ? ` ${own.film}` : ""}`}>
      <div className={own.titleCopy}>
        <p className={own.titleEyebrow}>{words.short}</p>
        <h1>{over ? t.end : t.title}</h1>
        <p className={own.titleLead}>{over ? t.thanks : t.lead}</p>
        <div className={menuStyles.stack}>
          <MenuButton primary onClick={onStart}>{over ? t.again : t.play}</MenuButton>
          <MenuButton onClick={() => onPanel("options")}>{words.options}</MenuButton>
          <MenuButton onClick={() => onPanel("help")}>{words.how}</MenuButton>
          <MenuButton onClick={() => onPanel("credits")}>{words.credits}</MenuButton>
        </div>
        <a className={own.titleBack} href="/demos">← Demos</a>
      </div>
      <footer className={own.titleCredits}>
        <div><p>{words.made}</p><small>{t.credits} <a href="/lab/pixel-character">{t.lab}</a>.</small></div>
        <a href="https://github.com/DanielMartinezSebastian/pointclick-engine" target="_blank" rel="noreferrer">{words.project} ↗</a>
      </footer>
    </MenuLayer>
  </>;
}

export function LastLightPanel({ panel, lang, texts, muted, names, presentation, fullscreen, canFullscreen, onBack, onLeave, onMute, onNames, onLanguage, onPresentation, onFullscreen }: {
  panel: MenuPanelId; lang: Lang; texts: TitleWords; muted: boolean; names: boolean; presentation: Presentation;
  fullscreen: boolean; canFullscreen: boolean; onBack: () => void; /** Only during a game. */ onLeave?: () => void; onMute: () => void; onNames: (value: boolean) => void;
  onLanguage: (lang: Lang) => void; onPresentation: (patch: Partial<Presentation>) => void; onFullscreen: () => void;
}) {
  const t = MENU_WORDS[lang], frames = frameChoices(lang, "bass", presentation.frame);
  return <MenuLayer label={t[panel === "credits" ? "credits" : panel === "help" ? "how" : "options"]} active onBack={onBack}>
    <MenuPanel title={t[panel === "credits" ? "credits" : panel === "help" ? "how" : "options"]} size="medium" onClose={onBack} closeLabel={t.back}
      footer={<><span>{panel === "options" ? t.kept : "The Last Light"}</span><MenuButton onClick={onBack}>{t.back}</MenuButton></>}>
      {panel === "options" ? <>
        <MenuSelect label={t.language} value={lang} options={[{ id: "es", label: "Español" }, { id: "en", label: "English" }]} onChange={onLanguage} />
        <MenuToggle label={t.sound} value={!muted} onChange={onMute} />
        <MenuToggle label={t.names} value={names} onChange={onNames} />
        {canFullscreen && <MenuToggle label={t.full} value={fullscreen} onChange={onFullscreen} />}
        <MenuSelect reveals label={frames.label} value={presentation.frame} options={frames.options} onChange={(frame) => onPresentation({ frame, view: Math.max(BEFORE_THE_MONITOR, presentation.view) })} />
        {presentation.frame !== "simple" && <MenuSlider label={frames.distance} value={(presentation.view - PANORAMIC) / (1 - PANORAMIC)} onChange={(far) => onPresentation({ view: PANORAMIC + far * (1 - PANORAMIC) })} />}
        <p className={own.panelNote}>{t.frameHelp}</p>
        <ScreenSettings lang={lang} choice={presentation} sample="/assets/demos/last-light/pier.png" onChange={onPresentation} />
        {onLeave && <MenuButton onClick={onLeave}>{t.leave}</MenuButton>}
      </> : panel === "help" ? <div className={own.panelText}><p>{t.help}</p><p>{t.helpPhone}</p></div> : <div className={own.panelText}><h3>The Last Light</h3><p>{t.made}</p><p>{texts.credits} <a href="/lab/pixel-character">{texts.lab}</a>.</p><p><a href="/assets/lab/pixel-character/RobotExpressive.LICENSE.md" target="_blank" rel="noreferrer">RobotExpressive · CC0 ↗</a></p><p><a href="https://github.com/DanielMartinezSebastian/pointclick-engine" target="_blank" rel="noreferrer">pointclick-engine ↗</a></p></div>}
    </MenuPanel>
  </MenuLayer>;
}
