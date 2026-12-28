// node scripts/copy-file.mjs <origen> <destino>: lo que tsc no copia (hojas de estilos).
import { copyFileSync } from "node:fs";

copyFileSync(process.argv[2], process.argv[3]);
