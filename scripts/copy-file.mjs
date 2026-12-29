// node scripts/copy-file.mjs <from> <to>: what tsc does not copy (style sheets).
import { copyFileSync } from "node:fs";

copyFileSync(process.argv[2], process.argv[3]);
