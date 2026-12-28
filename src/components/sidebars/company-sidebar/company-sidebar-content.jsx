import { GitFork, Group } from "lucide-react"
import { SidebarContent, SidebarGroup, SidebarMenu } from "@/components/ui/sidebar"
import { useParams } from "next/navigation"
import { CollapsibleButton } from "./company-sidebar"
import { useAccess } from "@/hooks/use-access"
import { companyModuleChecks } from "@/lib/route-access"

export default function CompanySidebarContent({ modules, branches }) {
  const params = useParams()
  const { isLoading, hasAnyPermission } = useAccess()

  // Only the company modules this person can open. A module with no rule in lib/route-access.js is shown, as before.
  const visibleModules = (modules || [])
    .filter((module) => module.companylevel)
    .filter((module) => {
      const checks = companyModuleChecks(module.key)
      return !checks || (!isLoading && hasAnyPermission(checks))
    })

  return (
    <SidebarContent className={'bg-armylight text-sm text-zinc-100'}>
      <SidebarGroup>
        <SidebarMenu>
          <CollapsibleButton
            caps={'uppercase'}
            iconClass="text-core rotate-180 transform"
            defaultOpen={true}
            sidebarOpen={true}
            title={'Branches'}
            icon={GitFork}
            items={(branches || []).map((branch) => ({
              title: branch.name,
              url: `/dashboard/company/${params.companyId}/branches/${branch.id}`,
            }))}
            sidebarCollapse={false}
          />
          {visibleModules.length > 0 && (
            <CollapsibleButton
              caps={'capitalize'}
              iconClass="text-core"
              defaultOpen={true}
              sidebarOpen={true}
              title={'Company Modules'}
              icon={Group}
              items={visibleModules.map((module) => ({
                title: module.name,
                url: `/dashboard/company/${params.companyId}/${module.key}`,
              }))}
              sidebarCollapse={false}
            />
          )}
        </SidebarMenu>
      </SidebarGroup>
    </SidebarContent>
  )
}
