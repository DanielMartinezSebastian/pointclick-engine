import type { ReactNode } from "react";
import { DocsShell } from "./DocsShell";
import { linkTo, PAGES } from "./guide";

export default function Layout({ children }: { children: ReactNode }) {
  return <DocsShell items={[...PAGES.map(({ slug, title, section }) => ({ href: linkTo(slug), title, section })), { href: "/docs/reference", title: "Reference", section: "Every name" }]}>{children}</DocsShell>;
}
