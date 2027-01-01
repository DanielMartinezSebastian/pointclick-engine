// Makes `figure.glb` and `figure-wave.glb`: a little person of boxes with a skeleton, for the tests of 3D characters. Ours, in CC0. Use: node e2e/fixtures/make-figure.mjs
// The person looks to one side (+x) on purpose, and the second file only brings a movement, with the name that every file of Mixamo has.
import { writeFile } from "node:fs/promises";
import { AnimationClip, Bone, BoxGeometry, BufferAttribute, Group, MeshStandardMaterial, Quaternion, QuaternionKeyframeTrack, Skeleton, SkinnedMesh, Vector3, VectorKeyframeTrack, Color } from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

globalThis.FileReader ??= class { readAsArrayBuffer(blob) { void blob.arrayBuffer().then((data) => { this.result = data; this.onloadend?.(); }); } };

/** name, parent, where it is in its parent, and its box: middle and size, from the bone. */
const BONES = [
  ["Hips", null, [0, 0.9, 0], [0, 0.25, 0], [0.22, 0.6, 0.36], "#3f7f86"], ["Head", "Hips", [0, 0.6, 0], [0.02, 0.15, 0], [0.26, 0.3, 0.26], "#e8b796"],
  ["ArmL", "Hips", [0, 0.5, -0.24], [0, -0.28, 0], [0.11, 0.56, 0.1], "#2f5f66"], ["ArmR", "Hips", [0, 0.5, 0.24], [0, -0.28, 0], [0.11, 0.56, 0.1], "#2f5f66"],
  ["LegL", "Hips", [0, 0, -0.1], [0, -0.22, 0], [0.15, 0.46, 0.14], "#39405a"], ["ShinL", "LegL", [0, -0.45, 0], [0, -0.2, 0], [0.13, 0.42, 0.12], "#39405a"], ["FootL", "ShinL", [0, -0.41, 0], [0.05, 0, 0], [0.24, 0.08, 0.12], "#23222b"],
  ["LegR", "Hips", [0, 0, 0.1], [0, -0.22, 0], [0.15, 0.46, 0.14], "#39405a"], ["ShinR", "LegR", [0, -0.45, 0], [0, -0.2, 0], [0.13, 0.42, 0.12], "#39405a"], ["FootR", "ShinR", [0, -0.41, 0], [0.05, 0, 0], [0.24, 0.08, 0.12], "#23222b"],
];
function person() {
  const bones = new Map(), places = new Map(), parts = [];
  BONES.forEach(([name, parent, at, middle, size, colour], i) => {
    const bone = new Bone(), whole = new Vector3(...at).add(places.get(parent) ?? new Vector3()); bone.name = name; bone.position.set(...at); bones.get(parent)?.add(bone); bones.set(name, bone); places.set(name, whole);
    const box = new BoxGeometry(...size).translate(...whole.clone().add(new Vector3(...middle)).toArray()), count = box.getAttribute("position").count, tone = new Color(colour);
    box.setAttribute("skinIndex", new BufferAttribute(new Uint16Array(count * 4).fill(0).map((_, n) => (n % 4 ? 0 : i)), 4)); box.setAttribute("skinWeight", new BufferAttribute(new Float32Array(count * 4).map((_, n) => (n % 4 ? 0 : 1)), 4)); box.setAttribute("color", new BufferAttribute(new Float32Array(count * 3).map((_, n) => tone.toArray()[n % 3]), 3)); box.deleteAttribute("uv"); parts.push(box);
  });
  const mesh = new SkinnedMesh(mergeGeometries(parts), new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })), root = new Group(); mesh.name = "Body"; root.name = "Figure"; root.add(bones.get("Hips"), mesh); root.updateMatrixWorld(true); mesh.bind(new Skeleton([...bones.values()])); return root;
}
const STEPS = 16, times = (seconds) => Array.from({ length: STEPS + 1 }, (_, i) => (i / STEPS) * seconds), around = (axis, angle) => new Quaternion().setFromAxisAngle(new Vector3(...axis), angle).toArray();
/** `turns`: by bone, the angle at each part of the clip (0 to 1), around the axis that goes across (z), or along (x). */
const clip = (name, seconds, turns, more = []) => new AnimationClip(name, seconds, [...Object.entries(turns).map(([bone, [angle, axis = [0, 0, 1]]]) => new QuaternionKeyframeTrack(`${bone}.quaternion`, times(seconds), times(1).flatMap((part) => around(axis, angle(part))))), ...more]);
const wave = (part, late = 0) => Math.sin((part + late) * Math.PI * 2), swing = (late) => (part) => wave(part, late) * 0.5, /* The knee bends while the leg comes forward. */ knee = (late) => (part) => -Math.max(0, wave(part, late + 0.25)) * 0.9;
const IDLE = clip("Idle", 2, { Hips: [() => 0], ArmL: [(p) => wave(p) * 0.04], ArmR: [(p) => -wave(p) * 0.04], LegL: [() => 0], LegR: [() => 0], ShinL: [() => 0], ShinR: [() => 0] });
const WALK = clip("Walk", 1, { LegL: [swing(0)], LegR: [swing(0.5)], ShinL: [knee(0)], ShinR: [knee(0.5)], ArmL: [swing(0.5)], ArmR: [swing(0)] }, [new VectorKeyframeTrack("Hips.position", times(1), times(1).flatMap((p) => [0, 0.88 + Math.abs(wave(p)) * 0.02, 0]))]);
const WAVE = clip("mixamo.com", 1.5, { ArmR: [(p) => -2.6 * Math.min(1, Math.sin(p * Math.PI) * 2) + wave(p * 3) * 0.2, [1, 0, 0]] });
const save = async (file, scene, animations) => writeFile(new URL(file, import.meta.url), Buffer.from(await new GLTFExporter().parseAsync(scene, { binary: true, animations })));
await save("figure.glb", person(), [IDLE, WALK]);
const bones = person(); bones.getObjectByName("Body").removeFromParent(); await save("figure-wave.glb", bones, [WAVE]);
