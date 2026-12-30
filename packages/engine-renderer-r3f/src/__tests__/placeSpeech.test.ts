import { expect, it } from "vitest";
import { orderedAt } from "../lighting/ordered";
import { placeSpeech } from "../speech/placeSpeech";

it("a text goes over whoever says it, narrower near an edge, and only then aside", () => {
  expect(placeSpeech(160, [0, 320])).toEqual({ middle: 160, width: 150 });
  expect(placeSpeech(260, [0, 320])).toEqual({ middle: 260, width: 112 });
  expect(placeSpeech(310, [0, 320])).toEqual({ middle: 273, width: 86 });
  expect(placeSpeech(5, [0, 320]).middle).toBe(47);
});

it("in a narrow view it takes what there is", () => {
  expect(placeSpeech(150, [100, 170])).toEqual({ middle: 135, width: 62 });
});

it("the pattern lights the sixteen pixels of a cell one by one", () => {
  const cell = Array.from({ length: 16 }, (_, i) => orderedAt(i % 4, Math.floor(i / 4)) * 16 - 0.5);
  expect(cell).toEqual([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]);
});
