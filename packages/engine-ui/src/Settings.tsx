"use client";
// The settings every game has, over `createGameSettings`: sound, language and subtitles. They bring their labels in seven languages; the rest of the
// panel (and its order) is up to the game.
import { useSyncExternalStore, type ReactNode } from "react";
import type { GameSettings } from "@pointclick-engine/engine-core";
import { LONG_PRESS_RANGE } from "@pointclick-engine/engine-core/advanced";
import { MenuButton, MenuChoice, MenuPanel, MenuSelect, MenuSlider, MenuToggle } from "./GameMenu";
import { settingsTexts, type SettingsTexts } from "./settingsTexts";

/** Any: only what is common is touched here. */
type AnySettings = Pick<GameSettings, "volumes" | "subscribe"> & {
  readonly languages: readonly { id: string; label: string }[]; readonly defaults: { subtitles: boolean; swapButtons: boolean; longPressMs: number };
  get(): { subtitles: boolean; swapButtons: boolean; longPressMs: number }; set(change: { language?: string; subtitles?: boolean; swapButtons?: boolean; longPressMs?: number }): void; language(): string; reset(): void;
};
const useVolumes = ({ volumes }: AnySettings) => useSyncExternalStore(volumes.subscribe, volumes.getState, volumes.getState);
const useLanguage = (settings: AnySettings) => useSyncExternalStore(settings.subscribe, settings.language, () => settings.languages[0]!.id);
const useTexts = (settings: AnySettings, own?: Partial<SettingsTexts>): SettingsTexts => ({ ...settingsTexts(useLanguage(settings)), ...own });

export type SoundKind = "master" | "music" | "effects" | "voices";
export interface SettingsPartProps {
  settings: AnySettings;
  /** Labels of your own, instead of the built-in ones. */
  texts?: Partial<SettingsTexts>;
}

/** A slider per volume, and "mute everything". */
export function SoundSettings({ settings, texts, show = ["master", "music", "effects", "voices"], extra }: SettingsPartProps & {
  /** Those this game has, in order. */
  show?: readonly SoundKind[];
  /** Between the volumes and "mute everything". */
  extra?: ReactNode;
}) {
  const t = useTexts(settings, texts), now = useVolumes(settings), { volumes } = settings;
  // What has been muted on its own is seen at zero; moving its slider brings the sound back.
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

/** The language, if there is more than one: up to three, in sight; more, with arrows. */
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

/** For a game of two buttons: which one a tap is, and how long holding takes. They go to `useTouchMouseButtons` as `swap` and `longPressMs`. */
export function ButtonsSetting({ settings, texts }: SettingsPartProps) {
  const t = useTexts(settings, texts), [least, most] = LONG_PRESS_RANGE;
  const swap = useSyncExternalStore(settings.subscribe, () => settings.get().swapButtons, () => settings.defaults.swapButtons);
  const hold = useSyncExternalStore(settings.subscribe, () => settings.get().longPressMs, () => settings.defaults.longPressMs);
  return (
    <>
      <MenuToggle label={t.swap} value={swap} onChange={(on) => settings.set({ swapButtons: on })} />
      <MenuSlider label={t.hold} value={(hold - least) / (most - least)} onChange={(value) => settings.set({ longPressMs: Math.round((least + value * (most - least)) / 50) * 50 })} />
    </>
  );
}

/** The whole panel, for a game that needs no more: language, sound, its own (`children`) and reset. */
export function SettingsPanel({ settings, texts, show, onBack, title, subtitles = false, buttons = false, children }: SettingsPartProps & {
  show?: readonly SoundKind[]; onBack: () => void; title?: string;
  /** With voices, whether it is also seen in writing. */
  subtitles?: boolean;
  /** With two buttons, which one a tap is and how long holding takes. */
  buttons?: boolean;
  /** The game's own settings. */
  children?: ReactNode;
}) {
  const t = useTexts(settings, texts);
  return (
    <MenuPanel title={title ?? t.title} size="medium" onClose={onBack} closeLabel={t.back} footer={<><MenuButton onClick={settings.reset}>{t.reset}</MenuButton><MenuButton primary onClick={onBack}>{t.back}</MenuButton></>}>
      <LanguageSetting settings={settings} texts={texts} />
      <SoundSettings settings={settings} texts={texts} show={show} />
      {subtitles && <SubtitlesSetting settings={settings} texts={texts} />}
      {buttons && <ButtonsSetting settings={settings} texts={texts} />}
      {children}
    </MenuPanel>
  );
}
