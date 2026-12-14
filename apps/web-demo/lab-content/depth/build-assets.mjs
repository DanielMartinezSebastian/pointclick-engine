// Deterministic vector set for the depth workbench. Original schematic art, not final adventure art.
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const destination = new URL("../../public/assets/lab/depth/", import.meta.url);
await mkdir(destination, { recursive: true });
const svg = (body, box = "0 0 1920 1080", width = 1920, height = 1080) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${box}" shape-rendering="crispEdges">${body}</svg>`;
const assets = {};

assets["outside.svg"] = svg(`
  <rect x="-480" y="-270" width="2880" height="1620" fill="#344f66"/>
  <rect x="-480" y="310" width="2880" height="560" fill="#a17a76"/>
  <circle cx="540" cy="210" r="92" fill="#e6c696"/>
  <path d="M-480 600L-100 330 210 530 560 390 930 600 1280 350 1660 560 2050 340 2400 620V1350H-480Z" fill="#3b5560"/>
  <path d="M-480 760L-100 540 190 710 500 570 830 770 1180 530 1600 710 1950 520 2400 790V1350H-480Z" fill="#243f4b"/>
  <g fill="#d5b783"><rect x="310" y="570" width="18" height="23"/><rect x="355" y="570" width="18" height="23"/><rect x="660" y="600" width="18" height="23"/></g>
`, "-480 -270 2880 1620", 2880, 1620);

const floorLines = [650, 700, 765, 850, 965, 1115, 1310].map((y) => `<path d="M-480 ${y}H2400"/>`).join("");
const floorRays = [-2800, -1800, -1050, -480, 0, 480, 960, 1440, 1920, 2400, 3000, 3900, 4900]
  .map((x) => `<path d="M960 606L${x} 1350"/>`).join("");
assets["room.svg"] = svg(`
  <defs><mask id="window"><rect x="-480" y="-270" width="2880" height="1620" fill="white"/><rect x="245" y="170" width="455" height="420" fill="black"/></mask></defs>
  <g mask="url(#window)">
    <rect x="-480" y="-270" width="2880" height="1620" fill="#24535a"/>
    <rect x="-480" y="-270" width="2880" height="355" fill="#173e48"/>
    <path d="M-480 95H2400M-480 110H2400" stroke="#ac7b50" stroke-width="15"/>
    <rect x="-480" y="610" width="2880" height="740" fill="#9c6846"/>
    <g stroke="#6e4738" stroke-width="5">${floorLines}${floorRays}</g>
    <path d="M-480 595H2400" stroke="#4c342e" stroke-width="25"/>
    <path d="M-480 580H2400" stroke="#c0915e" stroke-width="10"/>
    <rect x="935" y="195" width="285" height="420" fill="#173c43" stroke="#112e38" stroke-width="18"/>
    <rect x="960" y="212" width="240" height="397" fill="#76503d" stroke="#bb8753" stroke-width="14"/>
    <rect x="990" y="245" width="180" height="132" fill="#674435" stroke="#9f704b" stroke-width="8"/>
    <rect x="990" y="412" width="180" height="157" fill="#674435" stroke="#9f704b" stroke-width="8"/>
    <circle cx="1164" cy="397" r="10" fill="#e9bb78"/>
    <rect x="1390" y="170" width="270" height="225" fill="#bc8d58"/>
    <rect x="1406" y="185" width="238" height="195" fill="#244352"/>
    <circle cx="1550" cy="238" r="28" fill="#e5c28a"/>
    <path d="M1406 355L1480 260 1550 355 1604 295 1644 355V380H1406Z" fill="#8d7773"/>
    <rect x="770" y="142" width="130" height="22" fill="#bb8b54"/>
    <g stroke="#18343c" stroke-width="5"><rect x="780" y="83" width="23" height="59" fill="#ad795d"/><rect x="808" y="65" width="27" height="77" fill="#c4b789"/><rect x="841" y="91" width="19" height="51" fill="#5d8990"/></g>
    <path d="M590 845L1230 845 1400 1085 400 1085Z" fill="#274e52" stroke="#b6a170" stroke-width="15"/>
    <path d="M625 874L1195 874 1315 1050 485 1050Z" fill="none" stroke="#668585" stroke-width="6"/>
  </g>
`, "-480 -270 2880 1620", 2880, 1620);

assets["window.svg"] = svg(`
  <g stroke="#b68a58" stroke-width="22" fill="none"><rect x="234" y="159" width="477" height="442"/><path d="M472 168V593M245 380H700"/></g>
  <path d="M215 605H730" stroke="#e2b87d" stroke-width="26"/>
  <path d="M205 140H740" stroke="#332e32" stroke-width="18"/>
  <g fill="#bb816e" stroke="#895d5b" stroke-width="10"><path d="M210 155H290L270 590 195 630Z"/><path d="M665 155H745L765 630 690 590Z"/></g>
  <path d="M235 160L225 585M711 160L730 585" stroke="#d7a18a" stroke-width="12"/>
`);

assets["bed.svg"] = svg(`
  <ellipse cx="350" cy="505" rx="330" ry="45" fill="#172e33" opacity=".45"/>
  <path d="M230 55Q430 0 665 70V315H230Z" fill="#8e593e" stroke="#4e3931" stroke-width="16"/>
  <path d="M260 87Q430 44 635 99V265H260Z" fill="#c1915d"/>
  <path d="M55 278L435 215 675 365 250 485Z" fill="#eadbb1" stroke="#524b47" stroke-width="12"/>
  <path d="M55 278L250 485V525L55 320Z" fill="#9b704d" stroke="#4e3931" stroke-width="12"/>
  <path d="M250 485L675 365V410L250 540Z" fill="#754b38" stroke="#4e3931" stroke-width="12"/>
  <path d="M122 302L433 247 650 374 266 478Z" fill="#557a83"/>
  <path d="M148 320L458 263M184 355L506 292M219 392L555 325M255 433L610 354" stroke="#9eb2a7" stroke-width="9"/>
  <path d="M201 238L372 208 447 258 267 298Z" fill="#eee2bd" stroke="#c0af87" stroke-width="8"/>
  <path d="M95 332V412M617 432V483" stroke="#4e3931" stroke-width="25"/>
`, "0 0 700 560", 700, 560);

assets["coat-rack.svg"] = svg(`
  <ellipse cx="160" cy="810" rx="139" ry="22" fill="#152a31" opacity=".4"/>
  <g stroke="#583d32" stroke-width="27" fill="none" stroke-linecap="square"><path d="M160 65V775M155 135L66 82M165 160L270 110M155 205L65 170M155 767L55 810M165 767L270 810"/></g>
  <path d="M161 72V752" stroke="#c08c57" stroke-width="13"/>
  <path d="M52 165L105 177 150 245 126 606 68 620 27 576 46 348 5 425 -5 389 35 242Z" fill="#a86752" stroke="#543f3b" stroke-width="13"/>
  <path d="M67 221L108 241 88 574M60 320L93 329M56 415L86 424" fill="none" stroke="#d59469" stroke-width="12"/>
  <path d="M183 170L252 134 294 194 316 535 251 555 200 504Z" fill="#325d65" stroke="#253e47" stroke-width="13"/>
  <path d="M244 179L264 481M217 330L285 315" stroke="#648c88" stroke-width="13"/>
  <path d="M80 76L74 43Q153 5 223 42L219 81Z" fill="#ba945a" stroke="#5d4533" stroke-width="11"/>
  <path d="M35 86Q152 43 257 88L257 103Q149 119 35 104Z" fill="#d4b377" stroke="#5d4533" stroke-width="10"/>
`, "-20 0 360 850", 360, 850);

assets["desk.svg"] = svg(`
  <path d="M30 265L649 175 900 308 242 455Z" fill="#be8e58" stroke="#4b3932" stroke-width="15"/>
  <path d="M30 265L242 455V495L30 306Z" fill="#674b39" stroke="#4b3932" stroke-width="12"/>
  <path d="M242 455L900 308V353L242 500Z" fill="#8b5e3e" stroke="#4b3932" stroke-width="12"/>
  <path d="M67 260L639 194M115 286L699 220M165 315L747 249M207 342L801 277" stroke="#d5a66c" stroke-width="6"/>
  <path d="M535 212L714 188 787 229 604 266Z" fill="#c3d0bb" stroke="#344e52" stroke-width="8"/>
  <path d="M541 198L714 174 787 215 604 252Z" fill="#6c8c86" stroke="#344e52" stroke-width="8"/>
  <path d="M226 270L377 219 520 245 530 334 389 313 273 362Z" fill="#e6d7ab" stroke="#685844" stroke-width="8"/>
  <path d="M377 219L389 313M284 285L355 258M295 308L360 283M408 254L483 270M414 279L489 295" stroke="#b09c74" stroke-width="5"/>
  <path d="M677 279Q738 262 775 290V349Q728 383 680 352Z" fill="#d7b99b" stroke="#675049" stroke-width="9"/>
  <ellipse cx="727" cy="287" rx="48" ry="19" fill="#69483e" stroke="#e9d1ad" stroke-width="9"/>
  <path d="M774 298Q840 284 813 345L774 350" fill="none" stroke="#d7b99b" stroke-width="18"/>
  <ellipse cx="209" cy="241" rx="67" ry="25" fill="#4d6162" stroke="#2e4146" stroke-width="10"/>
  <path d="M212 224L206 129 308 65" fill="none" stroke="#d2aa70" stroke-width="17"/>
  <path d="M272 26Q341 3 388 62L396 108 258 119Z" fill="#567d76" stroke="#2e4146" stroke-width="11"/>
  <path d="M261 117L396 107" stroke="#f1d89d" stroke-width="11"/>
`, "0 0 920 510", 920, 510);

for (const [name, content] of Object.entries(assets)) await writeFile(new URL(name, destination), content);
console.log(`Created ${Object.keys(assets).length} SVG layers in ${fileURLToPath(destination)}`);
