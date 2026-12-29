import type { LightingQuality } from "./backgroundLights";

/** Known software renderers (WebGL without a GPU): SwiftShader, llvmpipe/softpipe, Microsoft Basic Render. */
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render/i;
const QUALITIES: readonly LightingQuality[] = ["low", "medium", "high"];

/** What the automatic quality looks at. */
export interface QualityEnvironment {
  /** Name of the WebGL renderer (`UNMASKED_RENDERER_WEBGL`, or `RENDERER`). */
  renderer?: string | null;
  /** Whether the main pointer is a finger (`pointer: coarse`). */
  coarsePointer?: boolean;
  /** `navigator.deviceMemory` in GiB, if the browser gives it. */
  deviceMemory?: number;
  /** `?lighting=low|medium|high` in the URL: forces the quality (tests and screenshots). */
  override?: string | null;
}

/**
 * Default light quality when the host does not set it:
 * - a valid `?lighting=` in the URL: that one.
 * - a software renderer (no GPU): `low`.
 * - a touch device with 4 GiB of memory or less: `low`.
 * - otherwise: `medium`.
 * `low` paints 8 lights (6 of the scene with the flashlight on) and blurs at half resolution (see `QUALITY_LIGHT_COUNT`, `BLUR_QUALITY`). Pure.
 */
export function autoLightingQuality(env: QualityEnvironment): LightingQuality {
  const forced = env.override?.toLowerCase();
  if (forced && (QUALITIES as readonly string[]).includes(forced)) return forced as LightingQuality;
  if (env.renderer && SOFTWARE_RENDERER.test(env.renderer)) return "low";
  if (env.coarsePointer && env.deviceMemory !== undefined && env.deviceMemory <= 4) return "low";
  return "medium";
}

/** The environment of this browser for `autoLightingQuality`, from the WebGL context of the canvas. */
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
