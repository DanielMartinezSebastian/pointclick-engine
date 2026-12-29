// The pointers of the game (22 x 22) and their tip. They go inside the code: as loose files they were requested on reaching the first door, and if
// that request failed, there was no pointer. The drawings are those of public/assets/demos/bass-ref/mouse; the tip, that of Logic::fnCursorLeft and
// company.
export interface BassPointer { src: string; hot: [number, number] }
export const CURSORS: Record<"normal" | "cross" | "left" | "right" | "up" | "down", BassPointer> = {
  normal: { src: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABYAAAAWCAMAAADzapwJAAAACVBMVEVMaXEAAAD///8+wF/OAAAAAXRSTlMAQObYZgAAAAlwSFlzAAAD6AAAA+gBtXtSawAAAClJREFUeNpjYAQDBnTAyAQE2IUxRXGrxqoeaB0Oc0A6GLAB7KKjgAIAAGdeAD3GqccTAAAAAElFTkSuQmCC", hot: [0, 0] },
  cross: { src: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABYAAAAWCAMAAADzapwJAAAACVBMVEVMaXEAAAD///8+wF/OAAAAAXRSTlMAQObYZgAAAAlwSFlzAAAD6AAAA+gBtXtSawAAACtJREFUeNpjYAACRgZsgJGJkWhhRkagIYyMGEqBasEEMapJtBKnu0cBUQAAQeIAKUZiBLkAAAAASUVORK5CYII=", hot: [4, 4] },
  left: { src: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABYAAAAWCAMAAADzapwJAAAACVBMVEVMaXEAAAD///8+wF/OAAAAAXRSTlMAQObYZgAAAAlwSFlzAAAD6AAAA+gBtXtSawAAADRJREFUeNpjYAABRkYGLICRCZs4IxNQGEMCKAoCaOJQUTRhmChxqnGZjcsluNyNy5cjFQAArr0AdG35Ho4AAAAASUVORK5CYII=", hot: [0, 5] },
  right: { src: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABYAAAAWCAMAAADzapwJAAAACVBMVEVMaXEAAAD///8+wF/OAAAAAXRSTlMAQObYZgAAAAlwSFlzAAAD6AAAA+gBtXtSawAAADNJREFUeNpjYAACRkYGLICRkYkRiyBQGEMcJAYCjNiF0cThwqjiBFQzEuUSXO7G6csRCwCvHQB02LsaQgAAAABJRU5ErkJggg==", hot: [9, 4] },
  up: { src: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABYAAAAWCAMAAADzapwJAAAACVBMVEVMaXEAAAD///8+wF/OAAAAAXRSTlMAQObYZgAAAAlwSFlzAAAD6AAAA+gBtXtSawAAADhJREFUeNrlzjEOACAMQtH+3v/QhmgXZHCX8aWBVilUCk3UDi69fav7qDmcEux8+GlSNUD4MOq/WaqdAHTRQ3PLAAAAAElFTkSuQmCC", hot: [9, 4] },
  down: { src: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABYAAAAWCAMAAADzapwJAAAACVBMVEVMaXEAAAD///8+wF/OAAAAAXRSTlMAQObYZgAAAAlwSFlzAAAD6AAAA+gBtXtSawAAADdJREFUeNrljzEOACAMhMD/P9rU6FJvcJeRkEsLYEHHUfim3drQXr3H9zyObJ8uNNn1D4lsf2UCttUAdNSbY94AAAAASUVORK5CYII=", hot: [9, 4] },
};
