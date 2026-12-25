import { expect, it } from "vitest";
import { throughTo } from "@pointclick-engine/engine-core";
import { walkableEdgesSolid } from "../scene/walkableEnclosure";

const walkable = { outline: [[-5, -5], [5, -5], [5, 5], [-5, 5]] as [number, number][] };
it("los bordes del suelo no encierran fuera a quien un guion ha dejado en el umbral", () => {
  expect(walkableEdgesSolid([7, 1, 0], walkable)).toBe(false);
  expect(walkableEdgesSolid([4.8, 1, 0], walkable)).toBe(false); // un guion lo ha pegado al borde: no lo empuja
  expect(walkableEdgesSolid([4.35, 1, 0], walkable)).toBe(true); // hasta aquí llega andando: el borde lo frena
  expect(walkableEdgesSolid([0, 1, 0], walkable)).toBe(true);
});
it("un paseo de guion acaba en su destino aunque no haya ruta hasta él", () => {
  expect(throughTo([[4, 1, 0]], [0, 1, 0], [7, 1, 0])).toEqual([[4, 1, 0], [7, 1, 0]]);
  expect(throughTo([], [0, 1, 0], [7, 0, 0])).toEqual([[7, 1, 0]]);
  expect(throughTo([[7, 1, 0]], [0, 1, 0], [7, 0, 0])).toEqual([[7, 1, 0]]);
});
