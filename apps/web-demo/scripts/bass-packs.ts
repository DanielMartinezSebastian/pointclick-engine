// Puts the small images of Beneath a Steel Sky together in packs: each room requested between one and three thousand files of a KB.
// Use: npm run pack:bass (the build does it).
import path from "node:path";
import { packImages } from "@pointclick-engine/engine-renderer-r3f/tools";
import { bassImageUsers } from "../demo-content/bass-full/packs";

const { images, packs, bytes } = packImages({ publicDir: path.join(process.cwd(), "public"), out: "/assets/packs/bass", users: bassImageUsers() });
console.log(`${images} imágenes en ${packs} paquetes, ${Math.round(bytes / 1024)} KB`);
