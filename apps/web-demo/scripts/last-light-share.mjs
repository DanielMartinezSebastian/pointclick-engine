// The card that is seen when The Last Light is shared (Open Graph): the title of the game itself, without its menu. Use: node apps/web-demo/scripts/last-light-share.mjs [url]
import { chromium } from "playwright";
import sharp from "sharp";

const [url = "http://localhost:3000"] = process.argv.slice(2), browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, locale: "en-GB" });
await page.goto(`${url}/demos/last-light`); await page.getByTestId("last-light-title-robot").waitFor();
// What can be pressed, away; and the name, bigger.
await page.addStyleTag({ content: `nextjs-portal, [class*=titleBack], [class*=titleCopy] .pce-menu-stack, [data-testid=last-light-cursor] { display: none !important }
  [class*=titleMenu] { grid-template-columns: minmax(0, 1fr) 50% !important } [class*=titleCopy] h1 { font-size: 138px !important } [class*=titleCopy] h1 > * { animation: none !important }` });
await page.waitForTimeout(5000);
const data = await sharp(await page.screenshot()).jpeg({ quality: 88, chromaSubsampling: "4:4:4", mozjpeg: true }).toFile("apps/web-demo/public/assets/demos/last-light/share.jpg");
console.log(data.width, data.height, data.size); await browser.close();
