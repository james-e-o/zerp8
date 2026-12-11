"use client"

import { Bell, Eye } from "lucide-react"
import { ParamsProvider } from "@/components/params-provider"
import { Button } from "@/components/ui/button"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import ModuleSidebar from "@/components/sidebars/module-sidebar/module-sidebar"
import ModuleHeader from "@/components/headers/module-header"
import { BranchAssistantOverlay } from "@/components/ai/branch-assistant-context"

function ReadOnlyBanner() {
  return (
    <div
      role="status"
      className="mb-2 shrink-0 rounded-sm border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
    >
      <div className="flex items-center gap-2 text-xs font-semibold">
        <Eye className="h-3.5 w-3.5 shrink-0" />
        <span>View only. Your subscription no longer includes Accounting.</span>
      </div>
      <p className="mt-1 text-[10px] leading-relaxed opacity-90">
        You can view existing accounting records, but changes are unavailable.
      </p>
    </div>
  )
}

export default function AccountingLayoutClient({
  params,
  title,
  items,
  basePath,
  accessLevel,
  children,
}) {
  const readOnly = accessLevel === "read_only"

  return (
    <ParamsProvider params={params}>
      <SidebarProvider className="relative">
        <ModuleSidebar title={title} items={items} basePath={basePath} />

        <SidebarInset className="static h-svh overflow-hidden">
          <div className="flex h-full flex-col">
            <div className="h-12 border-b border-border">
              <ModuleHeader title={title}>
                <div className="flex">
                  <Button variant="ghost" size="icon" className="relative ml-3">
                    <Bell className="h-5 w-5" />
                    <span className="absolute -top-0.5 -right-0.5 flex size-3.5 translate-x-[-48.8%] translate-y-[48.9%] items-center justify-center rounded-full bg-rose-600 text-[9px] font-semibold text-white">
                      3
                    </span>
                  </Button>
                </div>
              </ModuleHeader>
            </div>

            <div className="relative min-h-0 grow overflow-hidden bg-background">
              {readOnly ? (
                <div className="flex h-full flex-col overflow-hidden px-2 py-2 md:px-4">
                  <ReadOnlyBanner />
                  <div className="min-h-0 grow overflow-hidden">{children}</div>
                </div>
              ) : (
                <div className="h-full overflow-hidden px-2 py-2 md:px-4">{children}</div>
              )}
              <BranchAssistantOverlay />
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </ParamsProvider>
  )
}
