import { readFileSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FIRST, linkTo, PAGES, render } from "../guide";
import { highlight } from "../highlight";
import { LiveGame } from "../live/LiveGame";
import { reference } from "../reference";
import styles from "../docs.module.css";

interface Props { params: Promise<{ slug?: string[] }> }
const REFERENCE = { slug: "reference", title: "Reference", summary: "Every public name, straight from the types. If it is not here, it is not a promise." };

export const dynamicParams = false;
export const generateStaticParams = () => [{ slug: [] }, ...PAGES.slice(1).map(({ slug }) => ({ slug: [slug] })), { slug: [REFERENCE.slug] }];
const find = async ({ params }: Props) => { const { slug = [FIRST] } = await params; return slug[0] === REFERENCE.slug ? REFERENCE : PAGES.find((page) => page.slug === slug[0]); };

export async function generateMetadata(props: Props): Promise<Metadata> {
  const page = await find(props);
  return { title: page && page.slug !== FIRST ? `${page.title} · Point & Click Engine` : "Point & Click Engine · Documentation", description: page?.summary, alternates: { canonical: linkTo(page?.slug ?? FIRST) } };
}

function Reference() {
  return reference().map(({ name, text, entries }) => {
    const values = entries.filter(({ kind }) => kind !== "type"), types = entries.filter(({ kind }) => kind === "type");
    return (
      <section key={name}>
        <h2 id={name}><a href={`#${name}`}>{name}</a></h2>
        <p>{text}</p>
        <dl className={styles.names}>{values.map((entry) => <div key={entry.name} id={entry.name}><dt>{entry.name}<span>{entry.signature}</span><small>{entry.kind}</small></dt>{entry.text && <dd>{entry.text}</dd>}</div>)}</dl>
        <details className={styles.source}><summary>{types.length} types</summary><ul className={styles.types}>{types.map((entry) => <li key={entry.name} title={entry.text}>{entry.name}</li>)}</ul></details>
      </section>
    );
  });
}

export default async function Page(props: Props) {
  const page = await find(props);
  if (!page) notFound();
  const guide = PAGES.find(({ slug }) => slug === page.slug), { html, headings } = guide ? render(guide) : { html: "", headings: reference().map(({ name }) => ({ id: name, text: name })) };
  const front = page.slug === FIRST;
  return (
    <article>
      <header className={styles.head}>
        <h1>{front ? "Point & Click Engine" : page.title}</h1>
        <p>{front ? "Adventures for the browser: rooms, puzzles, long conversations and a duck." : page.summary}</p>
        {headings.length > 2 && !front && <ul className={styles.toc}>{headings.map(({ id, text }) => <li key={id}><a href={`#${id}`}>{text}</a></li>)}</ul>}
      </header>
      {front && <LiveGame />}
      {front && (
        <details className={`${styles.source} ${styles.text}`}>
          <summary>Read its source: this is all of it</summary>
          <figure><figcaption>game.ts</figcaption><pre tabIndex={0}><code dangerouslySetInnerHTML={{ __html: highlight(readFileSync(path.join(process.cwd(), "app/docs/live/game.ts"), "utf8").replaceAll("\r\n", "\n").trim(), "ts") }} /></pre></figure>
        </details>
      )}
      {html ? <div className={styles.text} dangerouslySetInnerHTML={{ __html: html }} /> : <div className={styles.text}><Reference /></div>}
    </article>
  );
}
