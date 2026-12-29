/** The class names of `styles.css`: `menuStyles.panel` is `pce-menu-panel`. */
const named = (prefix: string): Record<string, string> => new Proxy({}, { get: (_, name) => (typeof name === "string" ? `${prefix}-${name}` : undefined) });

export const menuStyles = named("pce-menu");
export const screenStyles = named("pce-screen");
