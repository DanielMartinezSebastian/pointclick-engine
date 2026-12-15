// Los recorridos conservan sus acciones y aserciones; solo cambia la presentación.
export const fastMode = process.env.SMOKE_FAST !== "0";
const startedAt = performance.now();

export function smokeUrl(value) {
  const url = new URL(value);
  if (fastMode) url.searchParams.set("test", "fast");
  else if (url.searchParams.get("test") === "fast") url.searchParams.delete("test");
  return url.href;
}

export async function waitForSpeechOff(page, testId) {
  let quiet = 0;
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    await page.waitForTimeout(100); // Sondeo sostenido: incluye las frases encadenadas.
    const speech = await page.getByTestId(testId).getAttribute("data-speech");
    quiet = speech === "off" ? quiet + 1 : 0;
    if (quiet >= 3) return;
  }
  throw new Error(`El bocadillo de ${testId} no terminó`);
}

export function reportDuration() {
  console.log(`SMOKE_DURATION_MS=${Math.round(performance.now() - startedAt)} MODE=${fastMode ? "fast" : "normal"}`);
}
