// A light is painted twice with the same shader. First over what is there, each thing by its own colour: what is pale lights up and what is dark stays dark, so it has contrast. Then in
// the air, thinner, the same for everything. A veil would be only the second one.
import { AdditiveBlending, CustomBlending, DstColorFactor, OneFactor, ShaderMaterial, type IUniform } from "three";
import { PASS_VERTEX } from "./PicturePass";

/** The two materials, that share their uniforms, for `PicturePass`. The shader knows which one it is by `uAir`. */
export function lightPasses(uniforms: Record<string, IUniform>, fragmentShader: string): [ShaderMaterial, ShaderMaterial] {
  const common = { vertexShader: PASS_VERTEX, fragmentShader, transparent: true, depthTest: false, depthWrite: false, toneMapped: false };
  return [
    new ShaderMaterial({ ...common, uniforms: { ...uniforms, uAir: { value: false } }, blending: CustomBlending, blendSrc: DstColorFactor, blendDst: OneFactor }),
    new ShaderMaterial({ ...common, uniforms: { ...uniforms, uAir: { value: true } }, blending: AdditiveBlending }),
  ];
}
