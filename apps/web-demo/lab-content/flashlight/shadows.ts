import { type GameVec3 } from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA } from "@pointclick-engine/engine-core/advanced";
import { floorZ } from "../../adventure-content/layout";
export const PANEL_RECT = [0.57, 0.36, 0.12, 0.5] as const;
export const PANEL_Z = floorZ(910);
export const FAR_Z = floorZ(590);
export const CAMERA_COS = Math.cos(DEFAULT_SCENE_CAMERA.tilt), CAMERA_SIN = Math.sin(DEFAULT_SCENE_CAMERA.tilt);
const [, CY, CZ] = DEFAULT_SCENE_CAMERA.position, VIEW_HEIGHT = DEFAULT_SCENE_CAMERA.viewHeight;

/** Where a segment really crosses the upright plane of the post. */
export function panelCrossing(source: GameVec3, receiver: GameVec3, z = PANEL_Z): GameVec3 | null {
  const delta = receiver[2] - source[2];
  if (Math.abs(delta) < 1e-8) return null;
  const t = (z - source[2]) / delta;
  return t > 0 && t < 1 ? [source[0] + (receiver[0] - source[0]) * t, source[1] + (receiver[1] - source[1]) * t, z] : null;
}
export function panelFront(bodyZ: number, panelZ = PANEL_Z) { return bodyZ >= panelZ; }
export function pointToFrame(point: GameVec3, width: number, height = VIEW_HEIGHT) {
  return [point[0] / width + 0.5, ((point[1] - CY) * CAMERA_COS + (point[2] - CZ) * CAMERA_SIN) / height + 0.5] as const;
}
export function frameReceiver(uv: readonly number[], width: number, height = VIEW_HEIGHT): GameVec3 {
  const viewY = (uv[1] - 0.5) * height;
  const groundZ = CZ + (viewY - (-2.3 - CY) * CAMERA_COS) / CAMERA_SIN;
  const z = Math.max(FAR_Z, Math.min(40, groundZ));
  return [(uv[0] - 0.5) * width, CY + (viewY - (z - CZ) * CAMERA_SIN) / CAMERA_COS, z];
}
/** It is only injected into clones of the materials of THIS lab, never into the global renderer. */
export const PANEL_RAY_GLSL = `
uniform sampler2D uLabPanelMap;
uniform float uLabPanelEnabled;
float labRayTransmission(vec3 source, vec3 receiver) {
  if(uLabPanelEnabled<0.5) return 1.0;
  float dz=receiver.z-source.z;
  if(abs(dz)<0.00001) return 1.0;
  float t=(${PANEL_Z.toFixed(8)}-source.z)/dz;
  if(t<=0.0||t>=1.0) return 1.0;
  vec3 q=mix(source,receiver,t);
  vec2 screen=vec2(q.x/uSize.x+0.5,((q.y-${CY.toFixed(4)})*${CAMERA_COS.toFixed(10)}+(q.z-${CZ.toFixed(4)})*${CAMERA_SIN.toFixed(10)})/uSize.y+0.5);
  vec2 panelUV=(screen-vec2(${PANEL_RECT[0]},${1-PANEL_RECT[1]-PANEL_RECT[3]}))/vec2(${PANEL_RECT[2]},${PANEL_RECT[3]});
  if(panelUV.x<0.0||panelUV.x>1.0||panelUV.y<0.0||panelUV.y>1.0) return 1.0;
  return 1.0-texture2D(uLabPanelMap,panelUV).a;
}
`;
export const SHADOW_GLSL = PANEL_RAY_GLSL + `
uniform vec3 uLabTorchWorld;
uniform vec3 uLabBounceWorld;
uniform float uLabBodyZ;
uniform float uLabIsPanel;
float labShadow(vec2 frame, vec3 source) {
  if(uLabPanelEnabled<0.5) return 1.0;
  if(uLabIsPanel>0.5) return step(${PANEL_Z.toFixed(8)}, uLabBodyZ);
  float viewY=(frame.y-0.5)*uSize.y;
  float groundZ=${CZ.toFixed(4)}+(viewY-(-2.3-${CY.toFixed(4)})*${CAMERA_COS.toFixed(10)})/${CAMERA_SIN.toFixed(10)};
  float receiverZ=clamp(groundZ,${FAR_Z.toFixed(8)},40.0);
  vec3 receiver=vec3((frame.x-0.5)*uSize.x,${CY.toFixed(4)}+(viewY-(receiverZ-${CZ.toFixed(4)})*${CAMERA_SIN.toFixed(10)})/${CAMERA_COS.toFixed(10)},receiverZ);
  return labRayTransmission(source,receiver);
}
`;
