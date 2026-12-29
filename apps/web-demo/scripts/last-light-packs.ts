// Puts the frames of the robot of "The Last Light" together: nearly four hundred files of a KB.
// Use: npm run pack:last-light (the build does it).
import path from "node:path";
import { packImages } from "@pointclick-engine/engine-renderer-r3f/tools";
import { robotImages } from "../demo-content/last-light/robot";

const { images, packs, bytes } = packImages({ publicDir: path.join(process.cwd(), "public"), out: "/assets/packs/last-light", users: [new Set(robotImages())] });
console.log(`${images} images in ${packs} packs, ${Math.round(bytes / 1024)} KB`);
