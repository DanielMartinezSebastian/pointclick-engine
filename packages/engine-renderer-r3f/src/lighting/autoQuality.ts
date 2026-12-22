import type { LightingQuality } from "./backgroundLights";

/** Renderers de software conocidos (WebGL sin GPU): SwiftShader, llvmpipe/softpipe, Microsoft Basic Render. */
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render/i;
const QUALITIES: readonly LightingQuality[] = ["low", "medium", "high"];

/** Lo que mira la calidad automática. */
export interface QualityEnvironment {
  /** Nombre del renderer de WebGL (`UNMASKED_RENDERER_WEBGL`, o `RENDERER`). */
  renderer?: string | null;
  /** Si el puntero principal es táctil (`pointer: coarse`). */
  coarsePointer?: boolean;
  /** `navigator.deviceMemory` en GiB, si el navegador lo da. */
  deviceMemory?: number;
  /** `?lighting=low|medium|high` en la URL: fuerza la calidad (pruebas y capturas). */
  override?: string | null;
}

/**
 * Calidad de luz por defecto cuando el host no la fija (20.11). Criterio:
 * - `?lighting=` válido en la URL: esa.
 * - Renderer de software (sin GPU): `low`.
 * - Dispositivo táctil con 4 GiB de memoria o menos: `low`.
 * - En los demás casos: `medium`.
 * `low` pinta 8 luces (6 de escena con la linterna encendida) y el desenfoque a media resolución (ver `QUALITY_LIGHT_COUNT`, `BLUR_QUALITY`). Puro.
 */
export function autoLightingQuality(env: QualityEnvironment): LightingQuality {
  const forced = env.override?.toLowerCase();
  if (forced && (QUALITIES as readonly string[]).includes(forced)) return forced as LightingQuality;
  if (env.renderer && SOFTWARE_RENDERER.test(env.renderer)) return "low";
  if (env.coarsePointer && env.deviceMemory !== undefined && env.deviceMemory <= 4) return "low";
  return "medium";
}

/** El entorno de este navegador para `autoLightingQuality`, a partir del contexto WebGL del canvas. */
export function readQualityEnvironment(gl: WebGLRenderingContext | WebGL2RenderingContext | null): QualityEnvironment {
  let renderer: string | null = null;
  if (gl) {
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? "");
  }
  if (typeof window === "undefined") return { renderer };
  return {
    renderer,
    coarsePointer: window.matchMedia?.("(pointer: coarse)").matches ?? false,
    deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    override: new URLSearchParams(window.location.search).get("lighting"),
  };
}
