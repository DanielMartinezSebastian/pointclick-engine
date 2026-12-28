// Modelo del encaje de monitorStyle, separado para verificar formatos sin tocar el lab.
export const occupancy = (aperture, game) => Math.min(aperture / game, game / aperture);
export function geometry(variant, width, height, room = 0) {
  const [sw, sh] = variant.referenceSize ?? [1672, 941];
  const { x, y, width: w, height: h } = variant.screenRect;
  const farX = Math.max(x, sw - x - w), farY = Math.max(y, sh - y - h);
  const bx = 60 + (farX - 60) * room, by = 55 + (farY - 55) * room;
  const scale = Math.min(width / (w + 2 * bx), height / (h + 2 * by));
  const left = width / 2 - (x + w / 2) * scale, top = height / 2 - (y + h / 2) * scale;
  const covered = Math.max(0, Math.min(width, left + sw * scale) - Math.max(0, left));
  return { x: left, y: top, width: sw * scale, height: sh * scale, scale,
    screenX: (width - w * scale) / 2, screenY: (height - h * scale) / 2,
    screenW: w * scale, screenH: h * scale, sideGap: 1 - covered / width };
}
