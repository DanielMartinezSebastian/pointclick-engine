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
 * Composicion de ADR-0012, con la formula de `evaluateLight` del core en el plano del fondo:
 *   a_i       = intensidad * smoothstep(radio, 0, d)^dureza * cono
 *               (area: intensidad * caida desde el borde del rectangulo, ver `lightContribution`)
 *   total     = ambiente + sum(a_i);  luz = min(1, total)
 *   color     = (color_ambiente * ambiente + sum(color_i * a_i)) / total
 *   pixel     = mix(oscuro, lit * color, clamp(luz + emisivo, 0, 1))
 * Sin version oscura pintada, `oscuro` es negro: sin luces queda `lit * ambiente`. Lo emisivo se
 * ve tal cual (sin teñir) y no se apaga. Con ambiente blanco a 1 y sin luces, el plano sale tal
 * cual: asi lo usa el foco por capas en una escena sin `lighting`.
 *
 * Foco por capas: con `USE_BLUR` y `uBlur` > 0 cada capa se lee con un disco de `uBlurTaps`
 * muestras (espiral aurea) de radio `uBlur` (UV), con un sesgo de mipmap `uBlurBias` (1 = media
 * resolucion).
 */
const fragmentShader = /* glsl */ `
  #define MAX_LIGHTS ${MAX_SHADER_LIGHTS}
  #ifndef LIGHT_COUNT
  #define LIGHT_COUNT 0
  #endif
  #define MAX_BLUR_TAPS ${MAX_BLUR_TAPS}
  // Desplazamiento maximo del flujo (UV de la imagen): el del prototipo (0.045) rompia cauces estrechos.
  #define FLOW_AMPLITUDE 0.012
  // Variantes (defines, 20.11): cada material compila solo lo que usa. Sin ellas, una capa con luz
  // muestrea solo su imagen: HAS_DARK, DARK_FROM_FRAME, HAS_EMISSIVE, EMISSIVE_FROM_FRAME, HAS_MASK,
  // HAS_FLOW, HAS_DEPTH_MAP, HAS_ATMOSPHERE, HAS_NIGHT_IMAGE, HAS_SHADOWS y USE_BLUR.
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
  // Grupos (ADR-0016): mascara de bits de cada luz y bit del grupo de esta capa (1 = interior).
  uniform float uLightGroups[MAX_LIGHTS];
  uniform float uLightHardness[MAX_LIGHTS];
  uniform float uGroupBit;
  // Sombras de los planos (ADR-0017): posición de cada luz en el mundo; por oclusor, su alfa, su
  // encuadre, (z, fuerza, suavidad, alfa en el rojo) y a qué luces tapa; la cámara en reposo y el
  // suelo (centro x, y de los pies, z de la pared del fondo y del borde); qué oclusor es esta capa.
  uniform vec3 uLightWorld[MAX_LIGHTS];
  // Luz en el mundo (lighting.space = "world", ADR-0022): caída y cono en 3D sobre el punto que se ve en el
  // píxel (el mapa de receptores; en un plano con línea de suelo, su propia superficie vertical en uPlaneBaseZ).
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
  // Mapa de receptores (20.22): el punto del mundo de cada pixel del fondo, horneado a partir de las
  // paredes de la escena (shadowWalls); con uReceiverOn en 0 se usa la formula del suelo.
  uniform sampler2D uReceiverMap;
  uniform float uReceiverOn;
  uniform float uShadowSkip;
  uniform vec2 uBlur;
  uniform int uBlurTaps;
  uniform float uBlurBias;
  uniform float uLayerOpacity;
  uniform vec4 uRegion;
  uniform vec2 uContentShift;
  uniform vec2 uClipShift;
  uniform sampler2D uMask;
  uniform sampler2D uDepthMap;
  // Atmosfera del grupo (ADR-0016): niebla (color; densidad, near, far), tinte (rgb, fuerza),
  // exposicion, saturacion y noche, la profundidad del plano y su variante de noche.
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

  // Sin nightImage, la noche multiplica por esto (NIGHT_FALLBACK del core).
  #define NIGHT_FALLBACK vec3(0.22, 0.26, 0.38)
  vec3 gradeColor(vec3 c) {
    vec3 tinted = mix(c, c * uTint.rgb, uTint.a);
    vec3 exposed = tinted * uGrade.x;
    float luma = dot(exposed, vec3(0.2126, 0.7152, 0.0722));
    return mix(vec3(luma), exposed, uGrade.y);
  }

  #ifdef HAS_SHADOWS
  // Un pixel del encuadre (origen arriba a la izquierda) -> el punto del suelo que se ve en el (o
  // la pared del fondo, o el borde de delante): frameToReceiver del core.
  vec3 shadowReceiver(vec2 frame) {
    if (uReceiverOn > 0.5) return texture2D(uReceiverMap, vec2(frame.x, 1.0 - frame.y)).xyz;
    float c = cos(uShadowCamera.z);
    float s = sin(uShadowCamera.z);
    float viewY = (0.5 - frame.y) * uSize.y;
    float groundZ = uShadowCamera.y + (viewY - (uShadowView.y - uShadowCamera.x) * c) / s;
    float z = clamp(groundZ, uShadowView.z, uShadowView.w);
    return vec3((frame.x - 0.5) * uSize.x + uShadowView.x, uShadowCamera.x + (viewY - (z - uShadowCamera.y) * s) / c, z);
  }
  // El punto de una superficie vertical en z que se ve en el pixel: frameToWallReceiver con el pie en z.
  vec3 verticalAt(vec2 frame, float z) {
    float c = cos(uShadowCamera.z);
    float s = sin(uShadowCamera.z);
    float viewY = (0.5 - frame.y) * uSize.y;
    return vec3((frame.x - 0.5) * uSize.x + uShadowView.x, uShadowCamera.x + (viewY - (z - uShadowCamera.y) * s) / c, z);
  }
  // Cuanta luz de la fuente light llega a receiver tras el oclusor k: lightTransmission del core.
  float occluderTransmission(int k, sampler2D map, vec3 light, vec3 receiver, float lightBit) {
    vec4 prm = uOccParams[k];
    if (prm.y <= 0.0) return 1.0;
    if (mod(floor(uOccLights[k] / lightBit + 0.001), 2.0) < 0.5) return 1.0;
    // La propia pieza no se tapa a sí misma (su píxel está en su plano), salvo de las luces que tiene
    // detrás: su cara visible mira a la cámara y no la alumbra una luz de detrás (el marco de una puerta
    // con la lámpara del pasillo).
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
    // Sin suavidad, una muestra; con ella, cinco (UV de la pieza; la textura tiene el origen abajo).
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

  // Capa viva (ADR-0015): la imagen fluye a lo largo del mapa (rg = direccion, b = fuerza) con dos
  // fases desfasadas medio ciclo que se mezclan para que no se note el salto (prototipo /lab/magma).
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
    // Planos (ADR-0015): el contenido se desplaza uContentShift (UV) y el recorte uClipShift.
    // Fuera de la imagen desplazada no hay nada. Las luces se calculan sobre el contenido, asi que
    // siguen al plano. Sin desplazamiento ni mascara, es el plano de siempre.
    // Profundidad de este pixel respecto a la del plano (1 sin mapa): la usa la niebla.
    float depthFactor = 1.0;
  #ifdef HAS_DEPTH_MAP
    // Parallax por pixel (20.15): cada fragmento se desplaza segun su gris (0 = con el fondo,
    // 1 = el depth del plano). Dos pasos: se lee la profundidad donde caeria el pixel y se
    // corrige, para que los bordes entre profundidades no se rasguen.
    float d0 = texture2D(uDepthMap, clamp(vUv - uContentShift, 0.0, 1.0)).r;
    float d1 = texture2D(uDepthMap, clamp(vUv - uContentShift * d0, 0.0, 1.0)).r;
    vec2 uv = vUv - uContentShift * d1;
    depthFactor = d1;
  #else
    vec2 uv = vUv - uContentShift;
  #endif
    float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
    // El recorte va en coordenadas del encuadre (uRegion lleva el plano a su sitio en el).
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
    // Un plano con línea de suelo es una superficie vertical en ella: ahí le llega la luz y ahí se mira su sombra.
    if (uPlaneBaseZ > -1e8) receiver = verticalAt(vec2(sceneUv.x, 1.0 - sceneUv.y), uPlaneBaseZ);
  #endif
    vec3 sum = uAmbientColor * uAmbientIntensity;
    // Bucle de longitud fija (LIGHT_COUNT, define): el compilador lo desenrolla; con un break segun
    // un uniforme, los renderers de software lo ejecutan mucho mas lento (20.11).
    for (int i = 0; i < LIGHT_COUNT; i++) {
      vec4 prm = uLightParams[i];
      vec2 toPoint = p - uLightPositions[i];
      vec3 dir = uLightDirections[i];
      float a;
      if (dir.z > 1.5) {
        // Area: distancia al rectangulo (semi-tamano en dir.xy) y caida a lo largo de radio * suavidad.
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
      // Solo si la luz llega al grupo de esta capa (el bit uGroupBit de su mascara).
      a *= mod(floor(uLightGroups[i] / uGroupBit + 0.001), 2.0);
  #ifdef HAS_SHADOWS
      if (a > 0.0) a *= lightShadow(i, receiver);
  #endif
      sum += uLightColors[i] * a;
      total += a;
    }
    float light = min(1.0, total);
    vec3 color = total > 0.0 ? sum / total : uAmbientColor;
    // Una capa recortada del fondo usa las capas oscura y emisiva del fondo en su sitio del encuadre.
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
    // Atmosfera del grupo (ADR-0016, applyAtmosphere del core): tinte, exposicion y saturacion;
    // la noche (su variante o, sin ella, oscurecer y enfriar), que no toca lo emisivo; la niebla
    // por la profundidad del pixel.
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
/** Textura negra de 1x1 para los samplers sin imagen. */
function black(): DataTexture {
  if (!blackTexture) {
    blackTexture = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    blackTexture.needsUpdate = true;
  }
  return blackTexture;
}

/** Uniformes compartidos por el fondo y sus capas: ambiente, tamano del plano y luces. */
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

/** Luz neutra: ambiente blanco a 1 y sin luces (el plano se ve tal cual; para el foco sin luz). */
export function setNeutralUniforms(shared: SharedLightingUniforms): void {
  shared.uAmbientColor.value.set([1, 1, 1]);
  shared.uAmbientIntensity.value = 1;
  shared.uLightCount.value = 0;
}

/** Copia el ambiente de la escena a los uniformes (un color no valido cuenta como blanco). */
export function setAmbientUniforms(shared: SharedLightingUniforms, lighting: SceneLighting): void {
  const c = parseHexColor(lighting.ambient.color) ?? [1, 1, 1];
  shared.uAmbientColor.value.set(c);
  shared.uAmbientIntensity.value = Math.max(0, lighting.ambient.intensity);
}

/**
 * Material con luz para un plano del fondo o de una capa. Comparte los objetos de `shared`, asi
 * que actualizar sus valores una vez por frame ilumina a la vez el fondo y todas sus capas.
 */
/**
 * Las imagenes de color van en sRGB. R3F lo marca solo en las texturas que recibe por JSX
 * (`map={...}`); en un uniform hay que hacerlo a mano, o el plano sale lavado.
 */
function asColorTexture(texture: Texture): Texture {
  if (texture.colorSpace !== SRGBColorSpace) {
    texture.colorSpace = SRGBColorSpace;
    texture.needsUpdate = true;
  }
  return texture;
}

/**
 * Ajusta la variante del material al numero de luces de este frame (`uLightCount` de los
 * uniformes compartidos). Solo recompila cuando cambia: three guarda un programa por variante, asi
 * que volver a un numero ya visto es inmediato.
 */
export function syncLightCount(material: ShaderMaterial): void {
  const count = String(Math.max(0, Math.min(MAX_SHADER_LIGHTS, material.uniforms.uLightCount?.value ?? 0)));
  if (material.defines.LIGHT_COUNT === count) return;
  material.defines.LIGHT_COUNT = count;
  material.needsUpdate = true;
}

/** Defines de la variante del shader que necesita una capa. Puro. */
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
    /** Recorte de un plano de escena (blanco = visible). */
    mask?: Texture | null;
    /** Mapa de flujo de una capa viva (rg = direccion en UV, b = fuerza). */
    flow?: Texture | null;
    /** Mapa de profundidad de un plano (20.15): gris por pixel, 0 = con el fondo, 1 = `depth`. */
    depthMap?: Texture | null;
    /** Compila el paso de atmosfera (ADR-0016): el plano es de un grupo con `atmosphere`. */
    atmosphere?: boolean;
    /** Variante de noche de la imagen (`nightImage`); solo con `atmosphere`. */
    night?: Texture | null;
    /** Bit del grupo de la capa (`groupBit`); por defecto 1, el interior. */
    groupBit?: number;
    /** Oclusores de la escena (`shadowCount`): compila las sombras (ADR-0017). 0 o nada, sin sombras. */
    shadows?: number;
    /** Índice del oclusor que es esta misma capa (no se hace sombra a sí misma); -1 si ninguno. */
    shadowSkip?: number;
    /**
     * `dark` es la version oscura del fondo entero: se lee en la posicion del encuadre, no en la
     * de la capa (capas y planos recortados del fondo sin version oscura propia).
     */
    darkFromFrame?: boolean;
    /** Igual que `darkFromFrame`, para `emissive` (la mascara emisiva del fondo entero). */
    emissiveFromFrame?: boolean;
    /**
     * Compila el desenfoque del foco por capas (`uBlur`). Sin el, cada textura se lee una vez.
     * Solo hace falta mientras el foco por capas esta activo.
     */
    blur?: boolean;
    /** Línea de suelo del plano (`ScenePlane.baseZ`): con luz en el mundo, se ilumina como superficie vertical en ella. */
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
      // Propios de cada material: el radio depende de la capa (fondo o primer plano).
      uBlur: { value: new Vector2(0, 0) },
      uBlurTaps: { value: 12 },
      uBlurBias: { value: 0 },
      uLayerOpacity: { value: 1 },
      uRegion: { value: new Vector4(...(layers.rect ?? [0, 0, 1, 1])) },
      // Propios de un plano de escena (ADR-0015): desplazamiento del contenido y del recorte, en UV.
      uContentShift: { value: new Vector2(0, 0) },
      uClipShift: { value: new Vector2(0, 0) },
      uMask: { value: layers.mask ?? black() },
      uDepthMap: { value: layers.depthMap ?? black() },
      // Grupo y atmosfera (ADR-0016); neutros por defecto. Los pone el plano cada frame.
      uGroupBit: { value: layers.groupBit ?? 1 },
      uShadowSkip: { value: layers.shadowSkip ?? -1 },
      uPlaneBaseZ: { value: layers.baseZ ?? -1e9 },
      uFogColor: { value: new Vector3(1, 1, 1) },
      uFogParams: { value: new Vector3(0, 0, 1) },
      uTint: { value: new Vector4(1, 1, 1, 0) },
      uGrade: { value: new Vector3(1, 1, 0) },
      uPlaneDepth: { value: 0 },
      uNightMap: { value: layers.night ? asColorTexture(layers.night) : black() },
      // Capa viva: fase del flujo (ciclos) y latido del brillo, los pone el plano cada frame.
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
