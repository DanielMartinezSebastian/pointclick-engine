// The editor opens at the table of the scene. For a check that looks at all of its panels at once: it begins at the one that has them all, and stays there.
export function everyPanel(browser) {
  const begin = () => { try { localStorage.setItem("pce-studio:table", "all"); } catch { /* A page without storage. */ } };
  const context = browser.newContext.bind(browser), page = browser.newPage.bind(browser);
  browser.newContext = async (...args) => { const made = await context(...args); await made.addInitScript(begin); return made; };
  browser.newPage = async (...args) => { const made = await page(...args); await made.addInitScript(begin); return made; };
  return browser;
}
