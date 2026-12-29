"use client"

import { ParamsProvider } from "@/components/params-provider"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import ModuleSidebar from "@/components/sidebars/module-sidebar/module-sidebar"
import ModuleHeader from "@/components/headers/module-header"
import { BranchAssistantOverlay } from "@/components/ai/branch-assistant-context"

export default function InvoicesLayoutClient({ params, title, items, basePath, children }) {
  return (
    <ParamsProvider params={params}>
      <SidebarProvider className="relative">
        <ModuleSidebar title={title} items={items} basePath={basePath} />

        <SidebarInset className="h-svh overflow-hidden static">
          <div className="flex flex-col h-full">
            <div className="h-12 border-b border-border">
              <ModuleHeader title={title} />
            </div>

            <div className="relative min-h-0 grow overflow-hidden bg-background">
              <div className="h-full overflow-y-auto p-2">{children}</div>
              <BranchAssistantOverlay />
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </ParamsProvider>
  )
}
