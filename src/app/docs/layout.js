import DocsShell from "./components/docs-shell"

export const metadata = {
  title: "Docs | wipify",
  description: "Guides to setting up and using wipify.",
}

export default function DocsLayout({ children }) {
  return <DocsShell>{children}</DocsShell>
}
