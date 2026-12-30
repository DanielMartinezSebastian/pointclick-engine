/** How a colour is laid over the picture. */
export const PICTURE_BLENDS = ["multiply", "soft-light", "overlay", "color", "screen"] as const;
export interface Picture {
  /** 1 leaves them as they are. */
  brightness: number; contrast: number; saturation: number;
  /** Degrees that every colour turns. */
  hue: number;
  /** A colour over everything, how much of it (0, nothing) and how it mixes. */
  tint: string; tintStrength: number; blend: (typeof PICTURE_BLENDS)[number];
}
/** Nothing is changed. */
export const PLAIN_PICTURE: Picture = { brightness: 1, contrast: 1, saturation: 1, hue: 0, tint: "#6f9fc8", tintStrength: 0, blend: "soft-light" };

/** The CSS filter of a picture, without its tint. Empty if it changes nothing. */
export function pictureFilter({ brightness, contrast, saturation, hue }: Picture): string {
  return [brightness !== 1 && `brightness(${brightness})`, contrast !== 1 && `contrast(${contrast})`, saturation !== 1 && `saturate(${saturation})`, hue !== 0 && `hue-rotate(${hue}deg)`].filter(Boolean).join(" ");
}

/**
 * A general filter over everything that is drawn: the light and the colour of the whole game, or what each player likes in its options. It goes where
 * `ScreenEffect` goes, before it, so that the old screen is not filtered.
 */
export function PictureFilter({ picture }: { /** Only what changes. */ picture?: Partial<Picture> }) {
  const all = { ...PLAIN_PICTURE, ...picture }, filter = pictureFilter(all);
  return <>
    {filter && <div className="pce-picture" data-testid="picture-filter" style={{ backdropFilter: filter, WebkitBackdropFilter: filter }} />}
    {all.tintStrength > 0 && <div className="pce-picture" style={{ background: all.tint, opacity: all.tintStrength, mixBlendMode: all.blend }} />}
  </>;
}
