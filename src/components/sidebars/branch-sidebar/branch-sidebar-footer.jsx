import { SidebarFooter } from "@/components/ui/sidebar";
import { BranchSidebarFooterUser } from "./branch-sidebar-footer-user";
import { Settings, Users, Sparkles } from "lucide-react";
import { SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import { NoCollapsibleButton } from "./branch-sidebar";
import { AccessGate } from "@/components/access-gate";
import PoweredBy from "../powered-by";

export default function BranchSidebarFooter({ params, profile, branch, onAssistantClick }) {
  const { companyId, branchId } = params
  return (
    <SidebarFooter className={'bg-armylight pb-8 flex-col flex gap-2'} >
      <div className="flex-col flex gap-1">

        <SidebarMenuItem className="w-fit mb-1">
          <SidebarMenuButton
            type="button"
            tooltip="wipify AI"
            onClick={onAssistantClick}
            className="sidebar-ai-trigger w-fit max-w-full cursor-pointer whitespace-nowrap bg-blue-50 hover:bg-blue-100 hover:text-blue-500 text-blue-500"
          >
            <Sparkles className="" />
            <span className="ml-1 whitespace-nowrap font-Poppins text-sm font-medium">wipify AI</span>
          </SidebarMenuButton>
        </SidebarMenuItem>

        <NoCollapsibleButton className={``} url={`/dashboard/company/${companyId}/branches/${branchId}/staff`} title={'Staff'} icon={Users} active={false} name={'Staff'} badge={'branch'}/>

        {/* Same permission the route guard uses for branch settings (lib/route-access.js) */}
        <AccessGate resource="branch_info" verb="view">
          <NoCollapsibleButton className={``} url={`/dashboard/company/${companyId}/branches/${branchId}/settings`} title={'Settings'} icon={Settings} active={false} name={'Settings'} badge={'branch'}/>
        </AccessGate>
      </div>
      <BranchSidebarFooterUser user={profile} companyId={companyId} branch={branch} />
      <PoweredBy />
    </SidebarFooter>
  )
}
