"use client"

import { useParams } from "next/navigation"
import ModuleShell from "@/components/subscriptions/module-shell"
import { ProcurementProvider } from "./procurement-context"

// The frame, sidebar, header and the single access banner all live in ModuleShell.
export default function ProcurementLayoutClient({ params, title, items, basePath, profile, company, branch, access, children }) {
  // branchId comes straight from the URL, same way ProcurementOverviewPage
  // already reads it - no new prop plumbing needed from the server layout.
  const { branchId } = useParams()

  return (
    <ProcurementProvider branchId={branchId} accessLevel={access?.level}>
      <ModuleShell
        params={params}
        title={title}
        items={items}
        basePath={basePath}
        profile={profile}
        company={company}
        branch={branch}
        access={access}
        moduleKey="procurement"
        contentScroll="hidden"
      >
        {children}
      </ModuleShell>
    </ProcurementProvider>
  )
}
