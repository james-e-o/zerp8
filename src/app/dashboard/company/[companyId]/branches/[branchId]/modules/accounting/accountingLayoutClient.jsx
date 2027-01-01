"use client"

import ModuleShell from "@/components/subscriptions/module-shell"
import GoLiveBanner from "@/components/modules/accounting/go-live-banner"

// The frame, sidebar, header and the single access banner all live in ModuleShell.
// The go-live status strip sits above the page content: it shows while the branch is not live,
// or when a live branch has days the subscription did not cover, and is empty otherwise.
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
      <div className="flex h-full flex-col">
        <GoLiveBanner />
        <div className="min-h-0 grow">{children}</div>
      </div>
    </ModuleShell>
  )
}