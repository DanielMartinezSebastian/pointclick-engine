import { DataTexture, DoubleSide, SRGBColorSpace, ShaderMaterial, Vector2, Vector3, Vector4, type IUniform, type Texture } from "three";
import { type SceneLighting } from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA, parseHexColor } from "@pointclick-engine/engine-core/advanced";

import { MAX_SHADER_LIGHTS, type LightUniformData } from "./backgroundLights";
import { MAX_BLUR_TAPS } from "./cameraEffects";

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Composition of ADR-0012, with the formula of the core's `evaluateLight` on the plane of the background:
 * a_i       = intensity * smoothstep(radius, 0, d)^hardness * cone
 * (area: intensity * falloff from the edge of the rectangle, see `lightContribution`)
 * total     = ambient + sum(a_i);  light = min(1, total)
 * color     = (ambient_color * ambient + sum(color_i * a_i)) / total
 * pixel     = mix(dark, lit * color, clamp(light + emissive, 0, 1))
 * Without a painted dark version, `dark` is black: with no lights, `lit * ambient` is left. What is emissive is seen as it is (untinted) and does not
 * go out. With a white ambient at 1 and no lights, the plane comes out as it is: that is how the layered focus uses it in a scene without `lighting`.
 *
 * Layered focus: with `USE_BLUR` and `uBlur` > 0 each layer is read with a disc of `uBlurTaps` samples (a golden spiral) of radius `uBlur` (UV), with
 * a mipmap bias `uBlurBias` (1 = half resolution).
 */
const fragmentShader = /* glsl */ `
  #define MAX_LIGHTS ${MAX_SHADER_LIGHTS}
  #ifndef LIGHT_COUNT
  #define LIGHT_COUNT 0
  #endif
  #define MAX_BLUR_TAPS ${MAX_BLUR_TAPS}
  // Greatest offset of the flow (UV of the image): more than this breaks narrow channels.
  #define FLOW_AMPLITUDE 0.012
  // Variants (defines): each material only compiles what it uses. Without them, a lit layer
  // samples nothing but its image: HAS_DARK, DARK_FROM_FRAME, HAS_EMISSIVE, EMISSIVE_FROM_FRAME, HAS_MASK,
  // HAS_FLOW, HAS_DEPTH_MAP, HAS_ATMOSPHERE, HAS_NIGHT_IMAGE, HAS_SHADOWS and USE_BLUR.
  uniform sampler2D uLit;
  uniform sampler2D uDark;
  uniform sampler2D uEmissive;
  uniform vec3 uAmbientColor;
  uniform float uAmbientIntensity;
  uniform vec2 uSize;
  uniform int uLightCount;
  uniform vec2 uLightPositions[MAX_LIGHTS];
  uniform vec3 uLightColors[MAX_LIGHTS];
  uniform vec4 uLightParams[MAX_LIGHTS];
  uniform vec3 uLightDirections[MAX_LIGHTS];
  // Groups (ADR-0016): bit mask of each light and bit of this layer's group (1 = indoors).
  uniform float uLightGroups[MAX_LIGHTS];
  uniform float uLightHardness[MAX_LIGHTS];
  uniform float uGroupBit;
  // Shadows of the planes (ADR-0017): world position of each light; for each occluder, its alpha, its
  // frame, (z, strength, softness, alpha in red) and which lights it covers; the camera at rest and the
  // floor (centre x, y of the feet, z of the back wall and of the edge); which occluder this layer is.
  uniform vec3 uLightWorld[MAX_LIGHTS];
  // Light in the world (lighting.space = "world", ADR-0022): falloff and cone in 3D on the point seen at the
  // pixel (the receiver map; on a plane with a floor line, its own upright surface at uPlaneBaseZ).
  uniform vec3 uLightAim[MAX_LIGHTS];
  uniform float uWorldLighting;
  uniform float uPlaneBaseZ;
  uniform sampler2D uOccMap0;
  uniform sampler2D uOccMap1;
  uniform sampler2D uOccMap2;
  uniform sampler2D uOccMap3;
  uniform vec4 uOccRect[4];
  uniform vec4 uOccParams[4];
  uniform float uOccLights[4];
  uniform vec4 uShadowView;
  uniform vec3 uShadowCamera;
  // Receiver map: the point of the world at each pixel of the background, baked from the walls
  // of the scene (shadowWalls); with uReceiverOn at 0 the formula of the floor is used.
  uniform sampler2D uReceiverMap;
  uniform float uReceiverOn;
  uniform float uShadowSkip;
  uniform vec2 uBlur;
  uniform int uBlurTaps;
  uniform float uBlurBias;
  uniform float uLayerOpacity;
  uniform vec4 uRegion;
  uniform vec2 uContentShift;
  uniform vec2 uDrift;
  uniform vec2 uClipShift;
  uniform sampler2D uMask;
  uniform sampler2D uDepthMap;
  // Atmosphere of the group (ADR-0016): fog (colour; density, near, far), tint (rgb, strength),
  // exposure, saturation and night, the depth of the plane and its night version.
  uniform vec3 uFogColor;
  uniform vec3 uFogParams;
  uniform vec4 uTint;
  uniform vec3 uGrade;
  uniform float uPlaneDepth;
  uniform sampler2D uNightMap;
  uniform sampler2D uFlowMap;
  uniform float uFlowPhase;
  uniform float uFlowPulse;
  varying vec2 vUv;

  vec4 sampleLayer(sampler2D tex, vec2 uv) {
  #ifndef USE_BLUR
    return texture2D(tex, uv);
  #else
    if (uBlur.x <= 0.0 && uBlur.y <= 0.0) return texture2D(tex, uv);
    vec4 acc = texture2D(tex, uv, uBlurBias);
    float n = 1.0;
    for (int i = 0; i < MAX_BLUR_TAPS; i++) {
      if (i >= uBlurTaps) break;
      float fi = float(i);
      float r = sqrt((fi + 0.5) / float(uBlurTaps));
      float a = fi * 2.39996323;
      acc += texture2D(tex, uv + vec2(cos(a), sin(a)) * r * uBlur, uBlurBias);
      n += 1.0;
    }
    return acc / n;
  #endif
  }

  // Without nightImage, night multiplies by this (NIGHT_FALLBACK of the core).
  #define NIGHT_FALLBACK vec3(0.22, 0.26, 0.38)
  vec3 gradeColor(vec3 c) {
    vec3 tinted = mix(c, c * uTint.rgb, uTint.a);
    vec3 exposed = tinted * uGrade.x;
    float luma = dot(exposed, vec3(0.2126, 0.7152, 0.0722));
    return mix(vec3(luma), exposed, uGrade.y);
  }

  #ifdef HAS_SHADOWS
  // A pixel of the frame (origin at the top left) -> the point of the floor seen there (or
  // the back wall, or the front edge): frameToReceiver of the core.
  vec3 shadowReceiver(vec2 frame) {
    if (uReceiverOn > 0.5) return texture2D(uReceiverMap, vec2(frame.x, 1.0 - frame.y)).xyz;
    float c = cos(uShadowCamera.z);
    float s = sin(uShadowCamera.z);
    float viewY = (0.5 - frame.y) * uSize.y;
    float groundZ = uShadowCamera.y + (viewY - (uShadowView.y - uShadowCamera.x) * c) / s;
    float z = clamp(groundZ, uShadowView.z, uShadowView.w);
    return vec3((frame.x - 0.5) * uSize.x + uShadowView.x, uShadowCamera.x + (viewY - (z - uShadowCamera.y) * s) / c, z);
  }
  // The point of an upright surface at z seen at the pixel: frameToWallReceiver with its foot at z.
  vec3 verticalAt(vec2 frame, float z) {
    float c = cos(uShadowCamera.z);
    float s = sin(uShadowCamera.z);
    float viewY = (0.5 - frame.y) * uSize.y;
    return vec3((frame.x - 0.5) * uSize.x + uShadowView.x, uShadowCamera.x + (viewY - (z - uShadowCamera.y) * s) / c, z);
  }
  // How much light of the source reaches receiver past occluder k: lightTransmission of the core.
  float occluderTransmission(int k, sampler2D map, vec3 light, vec3 receiver, float lightBit) {
    vec4 prm = uOccParams[k];
    if (prm.y <= 0.0) return 1.0;
    if (mod(floor(uOccLights[k] / lightBit + 0.001), 2.0) < 0.5) return 1.0;
    // The piece does not cover itself (its pixel is on its plane), except from the lights behind it:
    // the side that is seen faces the camera, and a light behind does not reach it (a door frame
    // with the lamp of the corridor).
    if (float(k) == uShadowSkip) return light.z < prm.x ? 1.0 - prm.y : 1.0;
    float dz = receiver.z - light.z;
    if (abs(dz) < 0.00001) return 1.0;
    float t = (prm.x - light.z) / dz;
    if (t <= 0.0 || t >= 1.0) return 1.0;
    vec3 q = mix(light, receiver, t);
    float c = cos(uShadowCamera.z);
    float s = sin(uShadowCamera.z);
    vec2 frame = vec2((q.x - uShadowView.x) / uSize.x + 0.5, 0.5 - ((q.y - uShadowCamera.x) * c + (q.z - uShadowCamera.y) * s) / uSize.y);
    vec4 rect = uOccRect[k];
    vec2 uv = (frame - rect.xy) / rect.zw;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 1.0;
    // Without softness, one sample; with it, five (UV of the piece; the texture has its origin at the bottom).
    if (prm.z <= 0.0) {
      vec4 one = texture2D(map, vec2(uv.x, 1.0 - uv.y));
      return 1.0 - prm.y * (prm.w > 0.5 ? one.r : one.a);
    }
    float alpha = 0.0;
    for (int j = 0; j < 5; j++) {
      vec2 o = j == 0 ? vec2(0.0) : (j == 1 ? vec2(prm.z, 0.0) : (j == 2 ? vec2(-prm.z, 0.0) : (j == 3 ? vec2(0.0, prm.z) : vec2(0.0, -prm.z))));
      vec2 p = clamp(uv + o, 0.0, 1.0);
      vec4 texel = texture2D(map, vec2(p.x, 1.0 - p.y));
      alpha += prm.w > 0.5 ? texel.r : texel.a;
    }
    return 1.0 - prm.y * clamp(alpha / 5.0, 0.0, 1.0);
  }
  float lightShadow(int i, vec3 receiver) {
    float lightBit = pow(2.0, float(i));
    vec3 light = uLightWorld[i];
    float t = 1.0;
  #if OCCLUDER_COUNT > 0
    t *= occluderTransmission(0, uOccMap0, light, receiver, lightBit);
  #endif
  #if OCCLUDER_COUNT > 1
    t *= occluderTransmission(1, uOccMap1, light, receiver, lightBit);
  #endif
  #if OCCLUDER_COUNT > 2
    t *= occluderTransmission(2, uOccMap2, light, receiver, lightBit);
  #endif
  #if OCCLUDER_COUNT > 3
    t *= occluderTransmission(3, uOccMap3, light, receiver, lightBit);
  #endif
    return t;
  }
  #endif

  float hermite(float edge0, float edge1, float x) {
    float t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
  }

  // Living layer (ADR-0015): the image flows along the map (rg = direction, b = strength) with two
  // phases half a cycle apart, mixed so that the jump does not show (prototype in /lab/magma).
  vec4 sampleFlow(vec2 uv) {
  #ifndef HAS_FLOW
    return sampleLayer(uLit, uv);
  #else
    vec4 f = texture2D(uFlowMap, uv);
    vec2 dir = f.rg * 2.0 - 1.0;
    float phase = fract(uFlowPhase);
    float other = fract(phase + 0.5);
    vec4 a = sampleLayer(uLit, clamp(uv - dir * phase * FLOW_AMPLITUDE * f.b, 0.001, 0.999));
    vec4 b = sampleLayer(uLit, clamp(uv - dir * other * FLOW_AMPLITUDE * f.b, 0.001, 0.999));
    vec4 c = mix(a, b, abs(phase - 0.5) * 2.0);
    c.rgb *= 1.0 + f.b * uFlowPulse;
    return c;
  #endif
  }

  void main() {
    // Planes (ADR-0015): the content shifts by uContentShift (UV) and the cut-out by uClipShift.
    // There is nothing outside the shifted image. Lights are worked out on the content, so they
    // follow the plane.
    // Depth of this pixel relative to that of the plane (1 without a map): the fog uses it.
    float depthFactor = 1.0;
  #ifdef HAS_DEPTH_MAP
    // Parallax per pixel: each fragment shifts by its grey (0 = with the background,
    // 1 = the depth of the plane). In two steps: the depth is read where the pixel would fall and
    // then corrected, so that the edges between depths do not tear.
    float d0 = texture2D(uDepthMap, clamp(vUv - uContentShift, 0.0, 1.0)).r;
    float d1 = texture2D(uDepthMap, clamp(vUv - uContentShift * d0, 0.0, 1.0)).r;
    vec2 uv = vUv - uContentShift * d1;
    depthFactor = d1;
  #else
    vec2 uv = vUv - uContentShift;
  #endif
  #ifdef HAS_DRIFT
    // It goes round: there is always something inside.
    uv = fract(uv - uDrift);
    float inside = 1.0;
  #else
    float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  #endif
    // The cut-out is in coordinates of the frame (uRegion takes the plane to its place in it).
    vec2 frameUv = vec2(uRegion.x + vUv.x * uRegion.z, 1.0 - uRegion.y - uRegion.w + vUv.y * uRegion.w);
  #ifdef HAS_MASK
    float maskAlpha = texture2D(uMask, frameUv - uClipShift).r;
  #else
    float maskAlpha = 1.0;
  #endif
    vec4 lit = sampleFlow(uv);
    vec2 sceneUv = vec2(uRegion.x + uv.x * uRegion.z, 1.0 - uRegion.y - uRegion.w + uv.y * uRegion.w);
    vec2 p = (sceneUv - 0.5) * uSize;
    float total = uAmbientIntensity;
  #ifdef HAS_SHADOWS
    vec3 receiver = shadowReceiver(vec2(sceneUv.x, 1.0 - sceneUv.y));
    // A plane with a floor line is an upright surface on it: that is where light and shadow are worked out.
    if (uPlaneBaseZ > -1e8) receiver = verticalAt(vec2(sceneUv.x, 1.0 - sceneUv.y), uPlaneBaseZ);
  #endif
    vec3 sum = uAmbientColor * uAmbientIntensity;
    // A loop of fixed length (LIGHT_COUNT, a define): the compiler unrolls it; with a break on
    // a uniform, software renderers run it much more slowly.
    for (int i = 0; i < LIGHT_COUNT; i++) {
      vec4 prm = uLightParams[i];
      vec2 toPoint = p - uLightPositions[i];
      vec3 dir = uLightDirections[i];
      float a;
      if (dir.z > 1.5) {
        // Area: distance to the rectangle (half size in dir.xy) and falloff along radius * softness.
        float da = length(max(abs(toPoint) - dir.xy, 0.0));
        float reach = prm.y * prm.w;
        float areaFalloff = da <= 0.0 ? 1.0 : (reach > 0.0 ? hermite(reach, 0.0, da) : 0.0);
        a = prm.x * pow(areaFalloff, uLightHardness[i]);
      } else {
        float d = length(toPoint);
        float cosTheta = d > 0.0 ? dot(toPoint / d, dir.xy) : 1.0;
  #ifdef HAS_SHADOWS
        if (uWorldLighting > 0.5) {
          vec3 toWorld = receiver - uLightWorld[i];
          d = length(toWorld);
          cosTheta = d > 0.0 ? dot(toWorld / d, uLightAim[i]) : 1.0;
        }
  #endif
        float falloff = pow(hermite(prm.y, 0.0, d), uLightHardness[i]);
        float cone = 1.0;
        if (dir.z > 0.5 && d > 0.0) {
          float theta = acos(clamp(cosTheta, -1.0, 1.0));
          float halfAngle = prm.z;
          float inner = halfAngle * (1.0 - prm.w);
          cone = inner >= halfAngle ? step(theta, halfAngle) : hermite(halfAngle, inner, theta);
        }
        a = prm.x * falloff * cone;
      }
      // Only if the light reaches the group of this layer (the bit uGroupBit of its mask).
      a *= mod(floor(uLightGroups[i] / uGroupBit + 0.001), 2.0);
  #ifdef HAS_SHADOWS
      if (a > 0.0) a *= lightShadow(i, receiver);
  #endif
      sum += uLightColors[i] * a;
      total += a;
    }
    float light = min(1.0, total);
    vec3 color = total > 0.0 ? sum / total : uAmbientColor;
    // A layer cut out of the background uses its dark and emissive layers, at its place in the frame.
  #if defined(HAS_EMISSIVE) && defined(EMISSIVE_FROM_FRAME)
    vec3 e3 = sampleLayer(uEmissive, sceneUv).rgb;
  #elif defined(HAS_EMISSIVE)
    vec3 e3 = sampleLayer(uEmissive, uv).rgb;
  #else
    vec3 e3 = vec3(0.0);
  #endif
    float emissive = max(e3.r, max(e3.g, e3.b));
  #if defined(HAS_DARK) && defined(DARK_FROM_FRAME)
    vec3 dark = sampleLayer(uDark, sceneUv).rgb;
  #elif defined(HAS_DARK)
    vec3 dark = sampleLayer(uDark, uv).rgb;
  #else
    vec3 dark = vec3(0.0);
  #endif
    vec3 shaded = lit.rgb * mix(color, vec3(1.0), emissive);
    vec3 outColor = mix(dark, shaded, clamp(light + emissive, 0.0, 1.0));
  #ifdef HAS_ATMOSPHERE
    // Atmosphere of the group (ADR-0016, applyAtmosphere of the core): tint, exposure and saturation;
    // night (its version or, without one, darker and colder), which leaves what is emissive alone; and fog
    // by the depth of the pixel.
    outColor = gradeColor(outColor);
  #ifdef HAS_NIGHT_IMAGE
    vec3 nightLit = sampleLayer(uNightMap, uv).rgb;
    vec3 nightColor = gradeColor(mix(dark, nightLit * mix(color, vec3(1.0), emissive), clamp(light + emissive, 0.0, 1.0)));
  #else
    vec3 nightColor = outColor * NIGHT_FALLBACK;
  #endif
    outColor = mix(outColor, nightColor, uGrade.z * (1.0 - clamp(emissive, 0.0, 1.0)));
    float fogDistance = max(0.0, -uPlaneDepth * depthFactor);
    float fogT = clamp((fogDistance - uFogParams.y) / max(1e-6, uFogParams.z - uFogParams.y), 0.0, 1.0);
    outColor = mix(outColor, uFogColor, clamp(uFogParams.x, 0.0, 1.0) * fogT);
  #endif
    gl_FragColor = vec4(outColor, lit.a * uLayerOpacity * inside * maskAlpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

let blackTexture: DataTexture | null = null;
/** A black 1x1 texture for the samplers without an image. */
function black(): DataTexture {
  if (!blackTexture) {
    blackTexture = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    blackTexture.needsUpdate = true;
  }
  return blackTexture;
}

/** Uniforms shared by the background and its layers: ambient, size of the plane and lights. */
export type SharedLightingUniforms = {
  uAmbientColor: IUniform<Float32Array>;
  uAmbientIntensity: IUniform<number>;
  uSize: IUniform<Vector2>;
  uLightCount: IUniform<number>;
  uLightPositions: IUniform<Float32Array>;
  uLightColors: IUniform<Float32Array>;
  uLightParams: IUniform<Float32Array>;
  uLightDirections: IUniform<Float32Array>;
  uLightGroups: IUniform<Float32Array>;
  uLightHardness: IUniform<Float32Array>;
  uLightWorld: IUniform<Float32Array>;
  uLightAim: IUniform<Float32Array>;
  uWorldLighting: IUniform<number>;
  uOccMap0: IUniform<Texture>;
  uOccMap1: IUniform<Texture>;
  uOccMap2: IUniform<Texture>;
  uOccMap3: IUniform<Texture>;
  uOccRect: IUniform<Float32Array>;
  uOccParams: IUniform<Float32Array>;
  uOccLights: IUniform<Float32Array>;
  uShadowView: IUniform<Vector4>;
  uShadowCamera: IUniform<Vector3>;
  uReceiverMap: IUniform<Texture>;
  uReceiverOn: IUniform<number>;
};

export function createSharedLightingUniforms(data: LightUniformData): SharedLightingUniforms {
  return {
    uAmbientColor: { value: new Float32Array([1, 1, 1]) },
    uAmbientIntensity: { value: 1 },
    uSize: { value: new Vector2(1, 1) },
    uLightCount: { value: 0 },
    uLightPositions: { value: data.positions },
    uLightColors: { value: data.colors },
    uLightParams: { value: data.params },
    uLightDirections: { value: data.directions },
    uLightGroups: { value: data.groups },
    uLightHardness: { value: data.hardness },
    uLightWorld: { value: data.world },
    uLightAim: { value: data.aim },
    uWorldLighting: { value: 0 },
    uOccMap0: { value: black() },
    uOccMap1: { value: black() },
    uOccMap2: { value: black() },
    uOccMap3: { value: black() },
    uOccRect: { value: new Float32Array(16) },
    uOccParams: { value: new Float32Array(16) },
    uOccLights: { value: new Float32Array(4) },
    uShadowView: { value: new Vector4(0, 0, 0, 0) },
    uShadowCamera: { value: new Vector3(DEFAULT_SCENE_CAMERA.position[1], DEFAULT_SCENE_CAMERA.position[2], DEFAULT_SCENE_CAMERA.tilt) },
    uReceiverMap: { value: black() },
    uReceiverOn: { value: 0 },
  };
}

/** Neutral light: a white ambient at 1 and no lights (the plane is seen as it is; for the focus without light). */
export function setNeutralUniforms(shared: SharedLightingUniforms): void {
  shared.uAmbientColor.value.set([1, 1, 1]);
  shared.uAmbientIntensity.value = 1;
  shared.uLightCount.value = 0;
}

/** Copies the ambient of the scene into the uniforms (an invalid colour counts as white). */
export function setAmbientUniforms(shared: SharedLightingUniforms, lighting: SceneLighting): void {
  const c = parseHexColor(lighting.ambient.color) ?? [1, 1, 1];
  shared.uAmbientColor.value.set(c);
  shared.uAmbientIntensity.value = Math.max(0, lighting.ambient.intensity);
}

/**
 * Lit material for a plane of the background or a layer. It shares the objects of `shared`, so updating their values once per frame lights the
 * background and all its layers.
 */
/**
 * Colour images are sRGB. R3F only marks the textures it gets through JSX (`map={...}`); in a uniform it has to be done by hand, or the plane comes
 * out washed out.
 */
function asColorTexture(texture: Texture): Texture {
  if (texture.colorSpace !== SRGBColorSpace) {
    texture.colorSpace = SRGBColorSpace;
    texture.needsUpdate = true;
  }
  return texture;
}

/**
 * Fits the variant of the material to the number of lights of this frame (`uLightCount` of the shared uniforms). It only compiles when it changes:
 * three keeps one program per variant, so going back to a number already seen is immediate.
 */
export function syncLightCount(material: ShaderMaterial): void {
  const count = String(Math.max(0, Math.min(MAX_SHADER_LIGHTS, material.uniforms.uLightCount?.value ?? 0)));
  if (material.defines.LIGHT_COUNT === count) return;
  material.defines.LIGHT_COUNT = count;
  material.needsUpdate = true;
}

/** Defines of the shader variant a layer needs. Pure. */
export function lightingDefines(layers: {
  dark?: Texture | null;
  emissive?: Texture | null;
  mask?: Texture | null;
  flow?: Texture | null;
  depthMap?: Texture | null;
  atmosphere?: boolean;
  night?: Texture | null;
  shadows?: number;
  darkFromFrame?: boolean;
  emissiveFromFrame?: boolean;
  blur?: boolean;
  drift?: boolean;
}): Record<string, string> {
  const defines: Record<string, string> = { LIGHT_COUNT: "0" };
  if (layers.dark) defines.HAS_DARK = "";
  if (layers.dark && layers.darkFromFrame) defines.DARK_FROM_FRAME = "";
  if (layers.emissive) defines.HAS_EMISSIVE = "";
  if (layers.emissive && layers.emissiveFromFrame) defines.EMISSIVE_FROM_FRAME = "";
  if (layers.mask) defines.HAS_MASK = "";
  if (layers.flow) defines.HAS_FLOW = "";
  if (layers.depthMap) defines.HAS_DEPTH_MAP = "";
  if (layers.atmosphere) defines.HAS_ATMOSPHERE = "";
  if (layers.shadows && layers.shadows > 0) {
    defines.HAS_SHADOWS = "";
    defines.OCCLUDER_COUNT = String(Math.min(4, layers.shadows));
  }
  if (layers.atmosphere && layers.night) defines.HAS_NIGHT_IMAGE = "";
  if (layers.blur) defines.USE_BLUR = "";
  if (layers.drift) defines.HAS_DRIFT = "";
  return defines;
}

export function createLightingMaterial(
  shared: SharedLightingUniforms,
  layers: {
    lit: Texture;
    dark?: Texture | null;
    emissive?: Texture | null;
    transparent?: boolean;
    rect?: [number, number, number, number];
    /** Cut-out of a scene plane (white = visible). */
    mask?: Texture | null;
    /** Flow map of a living layer (rg = direction in UV, b = strength). */
    flow?: Texture | null;
    /** Depth map of a plane: grey per pixel, 0 = with the background, 1 = `depth`. */
    depthMap?: Texture | null;
    /** Compiles the atmosphere pass (ADR-0016): the plane belongs to a group with `atmosphere`. */
    atmosphere?: boolean;
    /** Night version of the image (`nightImage`); only with `atmosphere`. */
    night?: Texture | null;
    /** Bit of the layer's group (`groupBit`); 1 by default, indoors. */
    groupBit?: number;
    /** Occluders of the scene (`shadowCount`): compiles the shadows (ADR-0017). 0 or nothing, no shadows. */
    shadows?: number;
    /** Index of the occluder that is this very layer (it casts no shadow on itself); -1 if none. */
    shadowSkip?: number;
    /**
     * `dark` is the dark version of the whole background: it is read at the position of the frame, not at that of the layer (layers and planes cut
     * out of the background without a dark version of their own).
     */
    darkFromFrame?: boolean;
    /** Like `darkFromFrame`, for `emissive` (the emissive mask of the whole background). */
    emissiveFromFrame?: boolean;
    /** Compiles the blur of the layered focus (`uBlur`). Without it, each texture is read once. Only needed while the layered focus is active. */
    blur?: boolean;
    /** The image goes round and round (`ScenePlane.drift`). */
    drift?: boolean;
    /** Floor line of the plane (`ScenePlane.baseZ`): with light in the world, it is lit as an upright surface on it. */
    baseZ?: number;
  },
): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    defines: lightingDefines(layers),
    uniforms: {
      ...shared,
      uLit: { value: asColorTexture(layers.lit) },
      uDark: { value: layers.dark ? asColorTexture(layers.dark) : black() },
      uEmissive: { value: layers.emissive ?? black() },
      // Each material's own: the radius depends on the layer (background or foreground).
      uBlur: { value: new Vector2(0, 0) },
      uBlurTaps: { value: 12 },
      uBlurBias: { value: 0 },
      uLayerOpacity: { value: 1 },
      uRegion: { value: new Vector4(...(layers.rect ?? [0, 0, 1, 1])) },
      // A scene plane's own (ADR-0015): offset of the content and of the cut-out, in UV.
      uContentShift: { value: new Vector2(0, 0) },
      uClipShift: { value: new Vector2(0, 0) },
      uDrift: { value: new Vector2(0, 0) },
      uMask: { value: layers.mask ?? black() },
      uDepthMap: { value: layers.depthMap ?? black() },
      // Group and atmosphere (ADR-0016); neutral by default. The plane sets them on every frame.
      uGroupBit: { value: layers.groupBit ?? 1 },
      uShadowSkip: { value: layers.shadowSkip ?? -1 },
      uPlaneBaseZ: { value: layers.baseZ ?? -1e9 },
      uFogColor: { value: new Vector3(1, 1, 1) },
      uFogParams: { value: new Vector3(0, 0, 1) },
      uTint: { value: new Vector4(1, 1, 1, 0) },
      uGrade: { value: new Vector3(1, 1, 0) },
      uPlaneDepth: { value: 0 },
      uNightMap: { value: layers.night ? asColorTexture(layers.night) : black() },
      // Living layer: phase of the flow (cycles) and beat of the brightness, set by the plane on every frame.
      uFlowMap: { value: layers.flow ?? black() },
      uFlowPhase: { value: 0 },
      uFlowPulse: { value: 0 },
    },
    side: DoubleSide,
    depthTest: false,
    depthWrite: false,
    transparent: layers.transparent ?? false,
  });
}
