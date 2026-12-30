// The card that is seen when The Last Light is shared (Open Graph): the title of the game itself, without its menu. Use: node apps/web-demo/scripts/last-light-share.mjs [url]
import { chromium } from "playwright";
import sharp from "sharp";

const [url = "http://localhost:3000"] = process.argv.slice(2), browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, locale: "en-GB" });
await page.goto(`${url}/demos/last-light`); await page.getByTestId("last-light-title-robot").waitFor();
// The words, in the middle of their side; what can be pressed, away.
await page.addStyleTag({ content: `nextjs-portal, [class*=titleCredits], [class*=titleBack], [class*=titleCopy] .pce-menu-stack, [class*=titleEyebrow], [data-testid=last-light-cursor] { display: none !important }
  [class*=titleCopy] { position: absolute !important; z-index: 25; color: #d2e0d9; inset: 0 40px 0 590px !important; display: flex !important; flex-direction: column; justify-content: center; margin: 0 !important; padding: 0 !important; transform: none !important; width: auto !important; max-width: none !important }
  [class*=titleCopy] h1 { font-size: 132px !important; line-height: .88 !important; margin: 0 0 26px !important } [class*=titleLead] { font-size: 32px !important; line-height: 1.2 !important; margin: 0 !important; max-width: 420px !important }` });
// Out of the menu, that has a place of its own on the page.
await page.evaluate(() => document.querySelector("[class*=__display]").insertBefore(document.querySelector("[class*=titleCopy]"), document.querySelector(".pce-picture")));
await page.waitForTimeout(5000);
const data = await sharp(await page.screenshot()).jpeg({ quality: 88, chromaSubsampling: "4:4:4", mozjpeg: true }).toFile("apps/web-demo/public/assets/demos/last-light/share.jpg");
console.log(data.width, data.height, data.size); await browser.close();
