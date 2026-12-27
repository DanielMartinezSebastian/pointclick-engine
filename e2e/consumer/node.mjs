import { act, createGameRuntime, createSaveGuard, otherwise, VERSION } from "@pointclick-engine/engine-core";
import { createPlaythrough } from "@pointclick-engine/engine-core/testing";
import { packImages, packVoices } from "@pointclick-engine/engine-renderer-r3f/tools";
for (const p of ["commands", "events", "ports", "types", "state", "testing"]) await import(`@pointclick-engine/engine-core/${p}`);
const runtime = createGameRuntime({});
console.log("core", VERSION, "guardar:", createSaveGuard(runtime).ready(), "herramientas:", typeof packImages, typeof packVoices, typeof createPlaythrough, typeof act, typeof otherwise);
runtime.dispose();
