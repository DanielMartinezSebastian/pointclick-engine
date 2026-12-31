// The materials of the lab. Every layer (colour, slope, depth…) comes out of the same shader, so all of them have exactly the same silhouette.
import * as THREE from "three";
import { buildPatternTile } from "./pixels";
import type { Layer, Settings } from "./settings";

const PASS: Record<Layer | "id", number> = { final: 0, albedo: 1, normal: 2, emissive: 3, depth: 4, material: 5, id: 6 };

/** Shape changes, in the world and after the pose: they work the same for a skinned character and for a chair. */
const SHAPE = /* glsl */`
uniform vec4 uShape; // block size, twist, sway, stretch
uniform float uTall;
vec3 shapeWorld(vec3 p) {
  float h = clamp(p.y / uTall, 0.0, 1.0);
  p.y *= uShape.w; p.xz /= sqrt(uShape.w);
  p.x += uShape.z * h * h;
  float a = uShape.y * h, c = cos(a), s = sin(a); p.xz = mat2(c, s, -s, c) * p.xz;
  return uShape.x > 0.0 ? floor(p / uShape.x + 0.5) * uShape.x : p;
}
`;
const PROJECT = /* glsl */`
vec4 mvPosition = vec4(transformed, 1.0);
#ifdef USE_BATCHING
  mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = viewMatrix * vec4(shapeWorld((modelMatrix * mvPosition).xyz), 1.0);
gl_Position = projectionMatrix * mvPosition;
`;

// Three's skinning, maps and shadows stay. Only the lighting equation changes: the light goes up in steps, and the pattern decides between two of them.
const BANDS = /* glsl */`
uniform sampler2D uPattern;
uniform float uPatternSize, uPatternSpace, uDensity, uBands, uPatternForce, uZone, uKeyEnergy;
uniform vec3 uKeyColor;
varying vec3 vViewPosition;
varying vec3 vRest;
varying vec3 vRestNormal;
float zoneOf(float light) {
  if (uZone < 0.5) return 1.0;
  if (uZone < 1.5) return clamp((0.55 - light) / 0.25, 0.0, 1.0);
  if (uZone < 2.5) return clamp(1.0 - abs(light - 0.5) / 0.3, 0.0, 1.0);
  return clamp((light - 0.45) / 0.25, 0.0, 1.0);
}
float threshold() {
  vec3 n = abs(normalize(vRestNormal));
  vec2 side = n.x > n.y && n.x > n.z ? vRest.zy : n.y > n.z ? vRest.xz : vRest.xy;
  vec2 pixel = uPatternSpace > 0.5 ? floor(vec2(gl_FragCoord.x, -gl_FragCoord.y) / uPatternSpace) : floor(side * uDensity);
  return texture2D(uPattern, (mod(pixel, uPatternSize) + 0.5) / uPatternSize).r;
}
float band(float light) {
  float steps = max(1.0, uBands - 1.0), scaled = clamp(light, 0.0, 1.0) * steps;
  return min(steps, floor(scaled) + step(mix(0.5, threshold(), uPatternForce * zoneOf(light)), fract(scaled))) / steps;
}
struct ToonMaterial { vec3 diffuseColor; };
void RE_Direct_Bands(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir,
  const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight) {
  // The colour of the light already carries the shadow map.
  float seen = clamp(max(max(directLight.color.r, directLight.color.g), directLight.color.b) / max(uKeyEnergy, 0.001), 0.0, 1.0);
  reflectedLight.directDiffuse += band(max(dot(geometryNormal, directLight.direction), 0.0) * seen) * uKeyColor * BRDF_Lambert(material.diffuseColor);
}
void RE_IndirectDiffuse_Bands(const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir,
  const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight) {
  reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert(material.diffuseColor);
}
#define RE_Direct RE_Direct_Bands
#define RE_IndirectDiffuse RE_IndirectDiffuse_Bands
`;

const LAYERS = /* glsl */`#include <dithering_fragment>
  if (uLayer > 0.5) {
    vec3 layer = vec3(0.0);
    if (uLayer < 1.5) layer = sRGBTransferOETF(vec4(diffuseColor.rgb, 1.0)).rgb;
    else if (uLayer < 2.5) layer = normalize(normal) * 0.5 + 0.5;
    else if (uLayer < 3.5) layer = sRGBTransferOETF(vec4(min(totalEmissiveRadiance, vec3(1.0)), 1.0)).rgb;
    else if (uLayer < 4.5) layer = vec3(1.0 - gl_FragCoord.z);
    else if (uLayer < 5.5) layer = vec3(1.0, roughnessFactor, metalnessFactor);
    else layer = uPart;
    gl_FragColor = vec4(layer, 1.0);
  } else gl_FragColor.a = 1.0;`;

type Painted = { mesh: THREE.Mesh; original: THREE.Material | THREE.Material[]; data: THREE.Material[]; clay: THREE.Material[]; bands: THREE.Material[] };

export class Materials {
  private pattern = new THREE.DataTexture(new Uint8Array([128]), 1, 1, THREE.RedFormat);
  private patternKey = "";
  private painted: Painted[] = [];
  private shape = { uShape: { value: new THREE.Vector4(0, 0, 0, 1) }, uTall: { value: 2.6 } };
  private layer = { uLayer: { value: 0 } };
  private light = {
    uPattern: { value: this.pattern as THREE.Texture }, uPatternSize: { value: 1 }, uPatternSpace: { value: 0 }, uDensity: { value: 24 }, uBands: { value: 4 },
    uPatternForce: { value: 0 }, uZone: { value: 0 }, uKeyEnergy: { value: 1 }, uKeyColor: { value: new THREE.Color() },
  };

  /** Takes over every mesh of a model. `disown` gives them back. */
  adopt(model: THREE.Object3D) {
    let part = 0;
    model.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const sources = (Array.isArray(node.material) ? node.material : [node.material]) as THREE.MeshStandardMaterial[];
      const colours = sources.map(() => { part++; return new THREE.Color().setHSL((part * .618034) % 1, 1, .5); });
      this.painted.push({ mesh: node, original: node.material, data: sources.map((m, i) => this.standard(m, colours[i]!, false)), clay: sources.map((m, i) => this.standard(m, colours[i]!, true)), bands: sources.map((m) => this.toon(m)) });
      node.castShadow = node.receiveShadow = true; node.frustumCulled = false;
      const shadow = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); shadow.onBeforeCompile = (shader) => this.bend(shader); shadow.customProgramCacheKey = () => "lab-shadow"; node.customDepthMaterial = shadow;
    });
  }

  disown() {
    for (const p of this.painted) { p.mesh.material = p.original; p.mesh.customDepthMaterial?.dispose(); p.mesh.customDepthMaterial = undefined; for (const m of [...p.data, ...p.clay, ...p.bands]) m.dispose(); }
    this.painted = [];
  }

  /** Changes the picture of a card, for the next frame. */
  wear(maps: { map: THREE.Texture; normalMap: THREE.Texture }) { for (const p of this.painted) for (const m of [...p.data, ...p.clay, ...p.bands]) Object.assign(m, maps); }

  /** What both kinds take from the material of the model. See-through parts are cut out: a pixel is there or it is not. */
  private common(source: THREE.MeshStandardMaterial) {
    return {
      color: source.color?.clone() ?? new THREE.Color("white"), map: source.map ?? null, alphaMap: source.alphaMap ?? null, alphaTest: source.alphaTest || (source.transparent ? .5 : 0),
      normalMap: source.normalMap ?? null, normalScale: source.normalScale?.clone() ?? new THREE.Vector2(1, 1), emissive: source.emissive?.clone() ?? new THREE.Color(0), emissiveMap: source.emissiveMap ?? null,
      emissiveIntensity: source.emissiveIntensity ?? 1, vertexColors: source.vertexColors ?? false, side: source.side,
    };
  }

  private standard(source: THREE.MeshStandardMaterial, part: THREE.Color, clay: boolean) {
    const material = new THREE.MeshStandardMaterial({ ...this.common(source), roughness: clay ? 1 : source.roughness ?? 1, metalness: clay ? 0 : source.metalness ?? 0, roughnessMap: clay ? null : source.roughnessMap ?? null, metalnessMap: clay ? null : source.metalnessMap ?? null });
    if (clay) { material.color.set("#cfc5b8"); if (!material.alphaTest) material.map = null; material.vertexColors = false; }
    material.onBeforeCompile = (shader) => {
      this.bend(shader); Object.assign(shader.uniforms, this.layer, { uPart: { value: part } });
      shader.fragmentShader = `uniform float uLayer; uniform vec3 uPart;\n${shader.fragmentShader.replace("#include <dithering_fragment>", LAYERS)}`;
    };
    material.customProgramCacheKey = () => "lab-layers"; return material;
  }

  private toon(source: THREE.MeshStandardMaterial) {
    const material = new THREE.MeshToonMaterial(this.common(source));
    material.onBeforeCompile = (shader) => {
      this.bend(shader); Object.assign(shader.uniforms, this.light);
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRest; varying vec3 vRestNormal;")
        // The place at rest, not in the pose: the pattern sticks to the cloth and moves with it.
        .replace("#include <begin_vertex>", "vec3 restScale = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)); vRest = position * restScale; vRestNormal = normal;\n#include <begin_vertex>");
      shader.fragmentShader = shader.fragmentShader.replace("#include <lights_toon_pars_fragment>", BANDS).replace("#include <dithering_fragment>", "#include <dithering_fragment>\ngl_FragColor.a = 1.0;");
    };
    material.customProgramCacheKey = () => "lab-bands"; return material;
  }

  private bend(shader: { uniforms: Record<string, { value: unknown }>; vertexShader: string }) {
    Object.assign(shader.uniforms, this.shape);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${SHAPE}`).replace("#include <project_vertex>", PROJECT);
  }

  setShape(block: number, twist: number, sway: number, stretch: number, tall: number) { this.shape.uShape.value.set(block, twist, sway, stretch); this.shape.uTall.value = tall; }

  /** `big`: how many times bigger than usual the model is. The pattern is drawn on it at the same size. */
  setLight(settings: Settings, key: THREE.DirectionalLight, big = 1) {
    const id = JSON.stringify([settings.pattern, settings.patternScale, settings.patternRotation, settings.customPattern]), light = this.light;
    if (id !== this.patternKey) {
      const { data, size } = buildPatternTile(settings); this.pattern.dispose(); this.pattern = new THREE.DataTexture(data, size, size, THREE.RedFormat);
      this.pattern.minFilter = this.pattern.magFilter = THREE.NearestFilter; this.pattern.wrapS = this.pattern.wrapT = THREE.RepeatWrapping; this.pattern.unpackAlignment = 1; this.pattern.needsUpdate = true;
      light.uPattern.value = this.pattern; light.uPatternSize.value = size; this.patternKey = id;
    }
    light.uPatternSpace.value = settings.patternSpace === "screen" ? settings.samples : 0; light.uDensity.value = settings.surfaceDensity / big; light.uBands.value = settings.shadeBands;
    light.uPatternForce.value = settings.dither && settings.ditherMode === "lighting" ? settings.ditherStrength / 100 : 0;
    light.uZone.value = ["all", "shadows", "midtones", "highlights"].indexOf(settings.ditherZone);
    const c = light.uKeyColor.value.copy(key.color).multiplyScalar(key.intensity); light.uKeyEnergy.value = Math.max(c.r, c.g, c.b);
  }

  /** Leaves the model ready to paint one layer. */
  use(layer: Layer | "id", settings: Settings) {
    this.layer.uLayer.value = layer === "final" && settings.shading === "flat" ? PASS.albedo : PASS[layer];
    const kind = layer === "final" ? settings.shading === "toon" ? "bands" : settings.shading === "clay" ? "clay" : "data" : layer === "albedo" && settings.shading === "clay" ? "clay" : "data";
    for (const p of this.painted) {
      for (const m of p[kind] as (THREE.Material & { flatShading: boolean })[]) if (m.flatShading !== settings.facets) { m.flatShading = settings.facets; m.needsUpdate = true; }
      p.mesh.material = Array.isArray(p.original) ? p[kind] : p[kind][0]!;
    }
  }

  dispose() { this.disown(); this.pattern.dispose(); }
}
