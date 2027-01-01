"use client";
// The frame of the documentation. Its only joke is the sentence line: like the games it is about, it says what you are about to do.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./docs.module.css";

interface Item { href: string; title: string; section?: string }
const VERBS: [test: RegExp, verb: string][] = [[/^#/, "Look at"], [/github\.com/, "Open"], [/\.txt$/, "Pick up"], [/^\/demos\/\w/, "Play"], [/^\/(lab|editor)/, "Push"], [/^\/docs/, "Walk to"]];
const sentence = (link: HTMLAnchorElement) => { const href = link.getAttribute("href") ?? ""; return `${VERBS.find(([test]) => test.test(href))?.[1] ?? "Use"} ${link.dataset.name ?? link.textContent ?? ""}`; };

export function DocsShell({ items, children }: { items: Item[]; children: ReactNode }) {
  const here = usePathname(), [open, setOpen] = useState(false), [line, setLine] = useState(""), scroller = useRef<HTMLDivElement>(null);
  const at = items.findIndex(({ href }) => href === here), before = items[at - 1], after = items[at + 1];
  useEffect(() => { scroller.current?.scrollTo(0, 0); queueMicrotask(() => { setOpen(false); setLine(""); }); }, [here]);
  const point = (target: EventTarget) => { const link = target instanceof Element ? target.closest("a") : null; setLine(link ? sentence(link) : ""); };
  return (
    <div ref={scroller} className={styles.page} lang="en" onPointerOver={(e) => point(e.target)} onFocus={(e) => point(e.target)}>
      <a className={styles.skip} href="#content">Skip to the content</a>
      <header className={styles.top}>
        <Link href="/docs" className={styles.brand} data-name="Introduction"><i aria-hidden="true" />Point &amp; Click Engine</Link>
        <nav aria-label="Site"><Link href="/demos">Demos</Link><Link href="/lab">Labs</Link><a href="https://github.com/DanielMartinezSebastian/pointclick-engine">GitHub</a></nav>
        <button type="button" aria-expanded={open} aria-controls="guide" onClick={() => setOpen(!open)}>{open ? "Close" : "Guide"}</button>
      </header>
      <div className={styles.body}>
        <nav id="guide" className={styles.side} data-open={open || undefined} aria-label="Guide">
          <ol>{items.map(({ href, title, section }, i) => <li key={href}>{section && section !== items[i - 1]?.section && <strong>{section}</strong>}<Link href={href} aria-current={href === here ? "page" : undefined}>{title}</Link></li>)}</ol>
        </nav>
        <main id="content" className={styles.main}>
          {children}
          <nav className={styles.steps} aria-label="Pages">
            {before ? <Link href={before.href} data-name={before.title}><small>Back</small>{before.title}</Link> : <span />}
            {after && <Link href={after.href} data-name={after.title}><small>Next</small>{after.title}</Link>}
          </nav>
        </main>
      </div>
      <p className={styles.sentence} aria-hidden="true">{line || "Walk to"}</p>
    </div>
  );
}
