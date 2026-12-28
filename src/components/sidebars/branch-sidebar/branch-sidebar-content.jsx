import { Blocks } from "lucide-react"
import { SidebarContent, SidebarGroup, SidebarMenu } from "@/components/ui/sidebar"
import { useParams } from "next/navigation"
import { useContext } from "react"
import { BranchContext } from "@/app/dashboard/company/[companyId]/branches/[branchId]/branchContext"
import { CollapsibleButton } from './branch-sidebar'
import { useAccess } from "@/hooks/use-access"
import { moduleChecks } from "@/lib/route-access"

export default function BranchSidebarContent({ modules }) {
  const params = useParams()
  const { moduleAccess } = useContext(BranchContext)
  const { isLoading, hasAnyPermission } = useAccess()

  // Only the modules this person can open. A module with no rule in lib/route-access.js is shown, as before.
  const visible = (modules || [])
    .filter((module) => module.branchlevel)
    .filter((module) => {
      const checks = moduleChecks(module.key)
      return !checks || (!isLoading && hasAnyPermission(checks))
    })

  return (
    <SidebarContent className="bg-armylight text-sm text-zinc-100">
      <SidebarGroup>
        <SidebarMenu>
          {visible.length > 0 && (
            <CollapsibleButton
              caps="capitalize"
              defaultOpen={true}
              iconClass="text-core"
              sidebarOpen={true}
              title="Branch Modules"
              icon={Blocks}
              items={visible.map((module) => ({
                title: module.name,
                // view-only in this branch: the sidebar shows a lock instead of a banner
                locked: moduleAccess?.[module.key]?.level === "read_only",
                url: `/dashboard/company/${params.companyId}/branches/${params.branchId}/modules/${module.key}`,
              }))}
              sidebarCollapse={false}
            />
          )}
        </SidebarMenu>
      </SidebarGroup>
    </SidebarContent>
  )
}
