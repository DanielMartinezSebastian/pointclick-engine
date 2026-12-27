// Junta en paquetes las imágenes pequeñas de Beneath a Steel Sky: cada sala pedía entre mil y tres mil archivos de un KB.
// Uso: npm run pack:bass (lo hace el build).
import path from "node:path";
import { packImages } from "@pointclick-engine/engine-renderer-r3f/tools";
import { bassImageUsers } from "../demo-content/bass-full/packs";

const { images, packs, bytes } = packImages({ publicDir: path.join(process.cwd(), "public"), out: "/assets/packs/bass", users: bassImageUsers() });
console.log(`${images} imágenes en ${packs} paquetes, ${Math.round(bytes / 1024)} KB`);
