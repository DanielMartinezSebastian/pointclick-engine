import { createContext, useContext } from "react";

import { DEFAULT_SPEECH_LAYOUT, type SpeechLayoutOptions } from "./speechLayout";

export const TextScaleContext = createContext(1);

/** El tamaño de letra elegido (`textScale` del visor), para un bocadillo o un menú propios. */
export const useTextScale = () => useContext(TextScaleContext);

/** Con la letra más grande el bocadillo crece, pero no pasa del ancho de siempre: salen más líneas. */
export function scaledSpeechLayout(scale: number): Required<SpeechLayoutOptions> {
  const { maxWidthEm, wideWidthEm, wideAfterLines } = DEFAULT_SPEECH_LAYOUT, wide = wideWidthEm / Math.max(1, scale);
  return { maxWidthEm: Math.min(maxWidthEm, wide), wideWidthEm: wide, wideAfterLines };
}
