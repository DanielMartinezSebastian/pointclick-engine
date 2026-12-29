import { createContext, useContext } from "react";

import { DEFAULT_SPEECH_LAYOUT, type SpeechLayoutOptions } from "./speechLayout";

export const TextScaleContext = createContext(1);

/** The chosen text size (`textScale` of the viewport), for a bubble or a menu of your own. */
export const useTextScale = () => useContext(TextScaleContext);

/** With bigger letters the bubble grows, but not beyond its usual width: there are more lines. */
export function scaledSpeechLayout(scale: number): Required<SpeechLayoutOptions> {
  const { maxWidthEm, wideWidthEm, wideAfterLines } = DEFAULT_SPEECH_LAYOUT, wide = wideWidthEm / Math.max(1, scale);
  return { maxWidthEm: Math.min(maxWidthEm, wide), wideWidthEm: wide, wideAfterLines };
}
