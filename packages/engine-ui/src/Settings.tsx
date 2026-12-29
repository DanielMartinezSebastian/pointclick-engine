"use client";
// Los ajustes que tiene todo juego, sobre `createGameSettings`: sonido, idioma y subtítulos. Traen sus rótulos en siete idiomas; el resto del panel
// (y su orden) lo pone el juego.
import { useSyncExternalStore, type ReactNode } from "react";
import type { GameSettings } from "@pointclick-engine/engine-core";
import { MenuButton, MenuChoice, MenuPanel, MenuSelect, MenuSlider, MenuToggle } from "./GameMenu";
import { settingsTexts, type SettingsTexts } from "./settingsTexts";

/** Cualquiera: aquí solo se toca lo común. */
type AnySettings = Pick<GameSettings, "volumes" | "subscribe"> & {
  readonly languages: readonly { id: string; label: string }[]; readonly defaults: { subtitles: boolean };
  get(): { subtitles: boolean }; set(change: { language?: string; subtitles?: boolean }): void; language(): string; reset(): void;
};
const useVolumes = ({ volumes }: AnySettings) => useSyncExternalStore(volumes.subscribe, volumes.getState, volumes.getState);
const useLanguage = (settings: AnySettings) => useSyncExternalStore(settings.subscribe, settings.language, () => settings.languages[0]!.id);
const useTexts = (settings: AnySettings, own?: Partial<SettingsTexts>): SettingsTexts => ({ ...settingsTexts(useLanguage(settings)), ...own });

export type SoundKind = "master" | "music" | "effects" | "voices";
export interface SettingsPartProps {
  settings: AnySettings;
  /** Rótulos propios, en vez de los de serie. */
  texts?: Partial<SettingsTexts>;
}

/** Un control por volumen y «silenciar todo». */
export function SoundSettings({ settings, texts, show = ["master", "music", "effects", "voices"], extra }: SettingsPartProps & {
  /** Los que tiene este juego, en orden. */
  show?: readonly SoundKind[];
  /** Entre los volúmenes y «silenciar todo». */
  extra?: ReactNode;
}) {
  const t = useTexts(settings, texts), now = useVolumes(settings), { volumes } = settings;
  // Lo silenciado aparte se ve a cero; al mover su control, suena.
  const rows: Record<SoundKind, [string, number, (value: number) => void]> = {
    master: [t.master, now.masterVolume, volumes.setMasterVolume],
    music: [t.music, now.musicMuted ? 0 : now.musicVolume, (value) => { volumes.setMusicMuted(false); volumes.setMusicVolume(value); }],
    effects: [t.effects, now.sfxMuted ? 0 : now.sfxVolume, (value) => { volumes.setSfxMuted(false); volumes.setSfxVolume(value); }],
    voices: [t.voices, now.voiceMuted ? 0 : now.voiceVolume ?? 1, (value) => { volumes.setVoiceMuted(false); volumes.setVoiceVolume(value); }],
  };
  return (
    <>
      {show.map((kind) => { const [label, value, change] = rows[kind]; return <MenuSlider key={kind} label={label} value={value} onChange={change} />; })}
      {extra}
      <MenuToggle label={t.mute} value={now.masterMuted} onChange={volumes.setMasterMuted} />
    </>
  );
}

/** El idioma, si hay más de uno: hasta tres, a la vista; más, con flechas. */
export function LanguageSetting({ settings, texts }: SettingsPartProps) {
  const t = useTexts(settings, texts), language = useLanguage(settings), options = settings.languages.map(({ id, label }) => ({ id, label }));
  if (options.length < 2) return null;
  const choose = (id: string) => settings.set({ language: id });
  return options.length > 3 ? <MenuSelect label={t.language} options={options} value={language} onChange={choose} /> : <MenuChoice label={t.language} options={options} value={language} onChange={choose} />;
}

export function SubtitlesSetting({ settings, texts }: SettingsPartProps) {
  const t = useTexts(settings, texts), subtitles = useSyncExternalStore(settings.subscribe, () => settings.get().subtitles, () => settings.defaults.subtitles);
  return <MenuToggle label={t.subtitles} value={subtitles} onChange={(on) => settings.set({ subtitles: on })} />;
}

/** El panel entero, para un juego que no necesita más: idioma, sonido, lo suyo (`children`) y restablecer. */
export function SettingsPanel({ settings, texts, show, onBack, title, subtitles = false, children }: SettingsPartProps & {
  show?: readonly SoundKind[]; onBack: () => void; title?: string;
  /** Con voces, si se ve también por escrito. */
  subtitles?: boolean;
  /** Los ajustes propios del juego. */
  children?: ReactNode;
}) {
  const t = useTexts(settings, texts);
  return (
    <MenuPanel title={title ?? t.title} size="medium" onClose={onBack} closeLabel={t.back} footer={<><MenuButton onClick={settings.reset}>{t.reset}</MenuButton><MenuButton primary onClick={onBack}>{t.back}</MenuButton></>}>
      <LanguageSetting settings={settings} texts={texts} />
      <SoundSettings settings={settings} texts={texts} show={show} />
      {subtitles && <SubtitlesSetting settings={settings} texts={texts} />}
      {children}
    </MenuPanel>
  );
}
