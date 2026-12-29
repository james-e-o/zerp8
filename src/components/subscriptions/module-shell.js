"use client"

import { ParamsProvider } from "@/components/params-provider"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import ModuleSidebar from "@/components/sidebars/module-sidebar/module-sidebar"
import ModuleHeader from "@/components/headers/module-header"
import { BranchAssistantOverlay } from "@/components/ai/branch-assistant-context"
import { ModuleAccessProvider } from "./module-access-context"
import ModuleAccessBanner from "./module-access-banner"

// The one frame every module uses: sidebar, header, the single access banner, content, assistant.
// A module layout client only decides what goes AROUND it (for example ProcurementProvider)
// and passes the same props it always passed.
//   access         what getBranchModuleAccessServer returned ({ level, reason, graceEndsAt })
//   contentScroll  "auto" = the shell scrolls the page (default), "hidden" = the page scrolls itself
export default function ModuleShell({
  params,
  title,
  items,
  basePath,
  profile,
  company,
  branch,
  access,
  moduleKey,
  contentScroll = "auto",
  children,
}) {
  return (
    <ParamsProvider params={params}>
      <ModuleAccessProvider access={access} moduleKey={moduleKey} moduleName={title}>
        <SidebarProvider className="relative">
          <ModuleSidebar title={title} items={items} basePath={basePath} profile={profile} company={company} branch={branch} />

          <SidebarInset className="h-svh overflow-hidden static">
            <div className="flex h-full flex-col">
              <div className="h-12 border-b border-border">
                <ModuleHeader title={title} />
              </div>

              <div className="relative min-h-0 grow overflow-hidden bg-background">
                <div className="flex h-full flex-col overflow-hidden py-2 md:px-4 px-2">
                  <ModuleAccessBanner />
                  <div className={`min-h-0 grow ${contentScroll === "hidden" ? "overflow-hidden" : "overflow-y-auto"}`}>
                    {children}
                  </div>
                </div>
                <BranchAssistantOverlay />
              </div>
            </div>
          </SidebarInset>
        </SidebarProvider>
      </ModuleAccessProvider>
    </ParamsProvider>
  )
}