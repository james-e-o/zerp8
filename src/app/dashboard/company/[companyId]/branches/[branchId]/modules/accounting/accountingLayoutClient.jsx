"use client"

import ModuleShell from "@/components/subscriptions/module-shell"

// The frame, sidebar, header and the single access banner all live in ModuleShell.
export default function AccountingLayoutClient({ params, title, items, basePath, profile, company, branch, access, children }) {
  return (
    <ModuleShell
      params={params}
      title={title}
      items={items}
      basePath={basePath}
      profile={profile}
      company={company}
      branch={branch}
      access={access}
      moduleKey="accounting"
      contentScroll="hidden"
    >
      {children}
    </ModuleShell>
  )
}
