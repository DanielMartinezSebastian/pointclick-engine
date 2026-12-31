import { describe, expect, it } from "vitest";
import { agentAsked } from "../viewport/agentSlot";

describe("what the address asks for an agent", () => {
  it("nothing, unless it says so", () => { expect(agentAsked("?debug=power")).toEqual({ agent: false, inside: false, seed: null }); expect(agentAsked("?agent=0")).toMatchObject({ agent: false }); });
  it("the editor brings it too", () => { expect(agentAsked("?editor=power")).toMatchObject({ agent: true, inside: false }); expect(agentAsked("?editor&agent=0")).toMatchObject({ agent: false }); });
  it("to play, to see the flags too, and always the same chance", () => {
    expect(agentAsked("?agent")).toEqual({ agent: true, inside: false, seed: null });
    expect(agentAsked("?agent=inside&seed=7")).toEqual({ agent: true, inside: true, seed: 7 });
  });
  it("a seed that is not a number is none", () => expect(agentAsked("?seed=abc")).toMatchObject({ seed: null }));
});
