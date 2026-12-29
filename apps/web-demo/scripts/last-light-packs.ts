// Puts the frames of the robot and of the ship of "The Last Light" together: more than four hundred files of a KB.
// Use: npm run pack:last-light (the build does it).
import path from "node:path";
import { packImages } from "@pointclick-engine/engine-renderer-r3f/tools";
import { LAST_LIGHT } from "../demo-content/last-light";
import { robotImages } from "../demo-content/last-light/robot";

const moving = LAST_LIGHT.scenes!.flatMap(({ sprites = [], overlays = [] }) => [...sprites.flatMap(({ animations }) => Object.values(animations).flatMap(({ frames }) => frames.map(({ image }) => image))), ...overlays.flatMap(({ animation }) => animation?.frames ?? [])]);

const { images, packs, bytes } = packImages({ publicDir: path.join(process.cwd(), "public"), out: "/assets/packs/last-light", users: [new Set(robotImages()), new Set(moving)] });
console.log(`${images} images in ${packs} packs, ${Math.round(bytes / 1024)} KB`);
