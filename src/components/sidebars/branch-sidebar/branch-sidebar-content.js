import { ChevronRight, Factory,Building,HomeIcon,Blocks,Boxes,Puzzle, Files, LayoutDashboard, Plus, Group, Building2, Rocket } from "lucide-react"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarTrigger, SidebarRail, SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, useSidebar } from "@/components/ui/sidebar"
import { Button, buttonVariants } from "@/components/ui/button"
import Image from "next/image"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useContext } from "react"
import { BranchContext } from "@/app/dashboard/company/[companyId]/branches/[branchId]/branchContext"
import {CollapsibleButton, NoCollapsibleButton} from './branch-sidebar'

export default function BranchSidebarContent({ modules, company }) {
  const params = useParams()
  const { currentBranch, moduleAccess } = useContext(BranchContext)
  const { open } = useSidebar()

  return (
    <SidebarContent className="bg-armylight text-sm text-zinc-100">
      <SidebarGroup>
        {currentBranch?.isheadoffice && open && (
          <div className="mx-2 mb-2 px-2.5 py-1 rounded-md bg-core_light w-fit">
            <span className="text-[10px] font-semibold text-core tracking-wide">HEAD OFFICE</span>
          </div>
        )}
        <SidebarMenu>
          <NoCollapsibleButton
            className="capitalize "
            iconClass="text-core"
            url={`/dashboard/company/${params.companyId}`}
            title="Dashboard"
            icon={Building2}
            active={false}
            name={`${company?.name.toUpperCase()} Dashboard`}
          />
          <NoCollapsibleButton
            className="capitalize"
            iconClass="text-core"
            url={`/dashboard/company/${params.companyId}/branches/${params.branchId}`}
            title="Dashboard"
            icon={Building}
            active={false}
            name={`${currentBranch?.name || params.branchId.toUpperCase()} Dashboard`}
          />
          {modules && modules.length > 0 && (
            <CollapsibleButton
              caps="capitalize"
              defaultOpen={true}
              iconClass="text-core"
              sidebarOpen={true}
              title="Branch Modules"
              icon={Blocks}
              items={[
                ...modules
                  .filter((module) => module.branchlevel)
                  .map((module) => ({
                    title: module.name,
                    // view-only in this branch: the sidebar shows a lock instead of a banner
                    locked: moduleAccess?.[module.key]?.level === "read_only",
                    url: `/dashboard/company/${params.companyId}/branches/${params.branchId}/modules/${module.key}`,
                  })),
              ]}
              sidebarCollapse={false}
            />
          )}
        </SidebarMenu>
      </SidebarGroup>
    </SidebarContent>
  )
}
