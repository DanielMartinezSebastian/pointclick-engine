import { GLITCH, type GlitchSettings } from "../../components/signal/glitch";

export type Screen = "window" | "tall" | "wide" | "desk";
export interface SignalSettings extends GlitchSettings { screen: Screen }
export const DEFAULTS: SignalSettings = { ...GLITCH, screen: "window" };
export const SCREENS: Record<Screen, { name: string; size: [number, number] | null }> = { window: { name: "Ventana", size: null }, tall: { name: "Móvil vertical", size: [390, 760] }, wide: { name: "Móvil tumbado", size: [844, 390] }, desk: { name: "Escritorio", size: [1600, 900] } };
