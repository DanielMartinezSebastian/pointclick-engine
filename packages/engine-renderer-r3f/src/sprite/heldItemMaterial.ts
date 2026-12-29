import { MeshBasicMaterial, Vector4, type Color } from "three";

/** Use this frame's lighting, including darkness; repeated draw passes do not compound dimming. */
export function updateHeldItemTint(material: MeshBasicMaterial, lighting: Color, lit: boolean): void {
  material.color.copy(lighting).multiplyScalar(lit ? 1 : 0.72);
}

/** The finger cutout shares the actor's lighting/normal uniforms and UVs. */
export function createHeldFingerMaterial() {
  let actor: MeshBasicMaterial | null = null;
  let programKey = "";
  const box = new Vector4();
  const material = new MeshBasicMaterial({ transparent: true, alphaTest: 0.05, depthTest: false, depthWrite: false, toneMapped: false });
  material.onBeforeCompile = (shader, renderer) => {
    // Actor color alone is white with normal lighting: inherit its shader too.
    actor?.onBeforeCompile(shader, renderer);
    shader.uniforms.uHeldFingerBox = { value: box };
    shader.fragmentShader = `uniform vec4 uHeldFingerBox;\n${shader.fragmentShader}`.replace(/void main\(\)\s*\{/, `void main() {
      // Without map (not loaded yet) there is no vMapUv: the variant compiles again when the texture arrives.
      #ifdef USE_MAP
      if (vMapUv.x < uHeldFingerBox.x || vMapUv.y < uHeldFingerBox.y || vMapUv.x > uHeldFingerBox.z || vMapUv.y > uHeldFingerBox.w) discard;
      #endif
    `);
  };
  material.customProgramCacheKey = () => `held-fingers|${programKey}`;
  return {
    material,
    sync(source: MeshBasicMaterial, bounds: readonly number[]) {
      const nextKey = `${source.uuid}|${source.customProgramCacheKey()}`;
      if (nextKey !== programKey) { programKey = nextKey; material.needsUpdate = true; }
      actor = source;
      material.map = source.map;
      material.color.copy(source.color);
      const [x0, y0, x1, y1] = bounds;
      box.set(x0, 1 - y1, x1, 1 - y0);
    },
  };
}
