import { Group, Mesh, MeshStandardMaterial, BoxGeometry } from "three";
import { expect, it } from "vitest";
import { amongPlanes, isPainted, setOrder } from "../scene/paintedOrder";
import { DEFAULT_CHARACTER_SIZE } from "../sprite/character";
import { turnTo, walkRate } from "../sprite/clipMotion";
import { solidCharacter } from "../sprite/SolidCharacter";

it("somebody of the content is a character like any other, and the same one when they change", () => {
  const made = solidCharacter({ id: "robot", src: "/robot.glb", scale: 0.5, actions: { wave: { clip: "Wave", seconds: 2.5 } } }), { frames, fps } = made.actions!.wave!;
  expect(made.modelFiles).toEqual(["/robot.glb"]); expect(made.size).toEqual(DEFAULT_CHARACTER_SIZE.map((n) => n / 2)); expect(frames.length / fps).toBeCloseTo(2.5); expect(fps).toBeGreaterThanOrEqual(1);
  expect(solidCharacter({ id: "robot", src: "/other.glb" }).model).toBe(made.model); expect(solidCharacter({ id: "fox", src: "/fox.glb" }).model).not.toBe(made.model);
});
it("turns the short way round, and steps as fast as it goes", () => {
  expect(turnTo(3, -3)).toBeCloseTo(Math.PI * 2 - 6); expect(turnTo(0, 1)).toBe(1);
  expect(walkRate(2, 2, 1)).toBe(1); expect(walkRate(4, 2, 1)).toBe(2); expect(walkRate(0, 2, 1)).toBe(0.35); expect(walkRate(4, 2, undefined)).toBe(1);
});
it("takes its turn among the painted planes, and gives the materials back", () => {
  expect(isPainted({ background: "/a.png" })).toBe(true); expect(isPainted({ background: "" })).toBe(false); expect(isPainted({ background: "/a.png", camera: { view: { position: [0, 1, 2], target: [0, 0, 0] } } })).toBe(false);
  const shared = new MeshStandardMaterial(), body = new Mesh(new BoxGeometry(), shared), head = new Mesh(new BoxGeometry(), shared), back = amongPlanes(new Group().add(body, head)); setOrder(body, 3);
  expect(body.material.transparent && body.material.depthWrite).toBe(true); expect(head.material).toBe(body.material); expect(shared.transparent).toBe(false); expect(body.renderOrder).toBe(3);
  back(); expect(body.material).toBe(shared); expect(body.renderOrder).toBe(0);
});
