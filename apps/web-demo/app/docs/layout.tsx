import type { ReactNode } from "react";
import { DocsShell } from "./DocsShell";
import { linkTo, PAGES } from "./guide";

export default function Layout({ children }: { children: ReactNode }) {
  return <DocsShell items={[...PAGES.map(({ slug, title }) => ({ href: linkTo(slug), title })), { href: "/docs/reference", title: "Reference" }]}>{children}</DocsShell>;
}
