// Dónde está cada sala, para nombrar las partidas guardadas.
const SPANISH: Record<string, string> = {
  "Crash site": "Lugar del accidente", Jungle: "Selva", Pinnacle: "Mirador", Missionaries: "Misión", "Amazon fortress": "Fortaleza de las Amazonas", "Pygmy village": "Poblado pigmeo", "Trader Bob's": "Tienda de Trader Bob",
  Jetty: "Embarcadero", Temple: "Templo", "Valley of the Mists": "Valle de las Nieblas", Rio: "Río", "Above the jungle": "Sobre la selva",
};
const PLACES: [number, number, string][] = [
  [1, 3, "Crash site"], [4, 6, "Jungle"], [7, 7, "Pinnacle"], [8, 12, "Jungle"], [13, 13, "Missionaries"], [14, 15, "Jungle"], [16, 19, "Amazon fortress"], [20, 20, "Pygmy village"], [21, 21, "Trader Bob's"],
  [22, 41, "Floda Inc."], [42, 42, "Jetty"], [43, 63, "Temple"], [64, 69, "Valley of the Mists"], [70, 73, "Hotel"], [74, 75, "Rio"], [76, 76, "Above the jungle"], [97, 102, "Temple"], [103, 103, "Floda Inc."],
];
/** El nombre de una sala. Las partidas guardan el nombre en inglés, que también vale para pedir el español. */
export function placeName(room: number | string, lang: "es" | "en" = "en"): string {
  const name = typeof room === "string" ? room : PLACES.find(([from, to]) => room >= from && room <= to)?.[2] ?? "Flight of the Amazon Queen";
  return lang === "es" ? SPANISH[name] ?? name : name;
}
