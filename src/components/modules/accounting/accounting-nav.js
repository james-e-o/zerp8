import { SECTIONS } from './sections'

// Sidebar items for the Accounting module. Wire these into your sidebar the way Sales is wired.
// root: the value of accountingRoots(...).company or .branch
export function accountingNav(scope, root) {
  const items = [{ label: 'Overview', href: root }]
  const sections = SECTIONS[scope] || {}
  for (const [key, section] of Object.entries(sections)) {
    items.push({ label: section.title, href: `${root}/${key}`, key })
  }
  return items
}
