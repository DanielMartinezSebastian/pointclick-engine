/** Los nombres de las clases de `styles.css`: `menuStyles.panel` es `pce-menu-panel`. */
const named = (prefix: string): Record<string, string> => new Proxy({}, { get: (_, name) => (typeof name === "string" ? `${prefix}-${name}` : undefined) });

export const menuStyles = named("pce-menu");
export const screenStyles = named("pce-screen");
