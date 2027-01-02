import type { StaticImageData } from "next/image";
import pixelCharacter from "../../public/assets/lab/index/3d-to-pixels.webp";
import relighting from "../../public/assets/lab/index/relighting.webp";
import volume from "../../public/assets/lab/index/volume.webp";
import flashlight from "../../public/assets/lab/index/flashlight.webp";
import lighting from "../../public/assets/lab/index/lighting.webp";
import depth from "../../public/assets/lab/index/depth.webp";
import planes from "../../public/assets/lab/index/planes.webp";
import foreground from "../../public/assets/lab/index/foreground.webp";
import stage3d from "../../public/assets/lab/index/stage-3d.webp";
import signal from "../../public/assets/lab/index/signal.webp";
import severalGames from "../../public/assets/lab/index/several-games.webp";
import exterior from "../../public/assets/lab/index/exterior.webp";
import tuner from "../../public/assets/lab/index/scene-tuner.webp";
import masks from "../../public/assets/lab/index/mask-editor.webp";
import foregroundMasks from "../../public/assets/lab/index/foreground-masks.webp";
import magma from "../../public/assets/lab/index/magma.webp";
import monitors from "../../public/assets/lab/index/monitors.webp";
import effects from "../../public/assets/lab/index/effects.webp";

const images: Record<string, StaticImageData> = { "pixel-character": pixelCharacter, relighting, volume, flashlight, lighting, depth, planes, foreground, exterior, "stage-3d": stage3d, signal, "several-games": severalGames,
  "scene-tuner": tuner, "mask-editor": masks, "foreground/masks": foregroundMasks, magma, monitors, effects };
export const thumbnail = (slug: string) => images[slug];
