// What there is, for language models: https://llmstxt.org
import { linkTo, PAGES } from "../docs/guide";

export const dynamic = "force-static";
export const GET = () => new Response(`# Point & Click Engine

> Engine for 2D and 2.5D point and click adventures in the browser. A game is plain TypeScript data; the core runs without a screen, so a test can play it whole.

The whole guide in one file: /llms-full.txt
Source: https://github.com/DanielMartinezSebastian/pointclick-engine

## Guide

${PAGES.map(({ slug, title, summary }) => `- [${title}](${linkTo(slug)}): ${summary}`).join("\n")}
- [Reference](/docs/reference): every public name of the packages
`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
