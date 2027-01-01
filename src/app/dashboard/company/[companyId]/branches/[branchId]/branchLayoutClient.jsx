"use client"

import { useContext } from "react"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { BranchSidebar } from "@/components/sidebars/branch-sidebar/branch-sidebar"
import BranchHeader from "@/components/headers/branch-header"
import GoLiveBanner from "@/components/modules/accounting/go-live-banner"
import { CompanyInfoContext } from "../../companyInfoProvider"
import { BranchContext } from "./branchContext"
import { BranchAssistantOverlay, BranchAssistantProvider, useBranchAssistant } from "@/components/ai/branch-assistant-context"

export default function BranchLayoutClient({ children, currentBranch, modules, moduleAccess, company }) {
  const parentContext = useContext(CompanyInfoContext)
  const companyInfo = company || parentContext?.info

  return (
    <BranchAssistantProvider branchName={currentBranch?.name}>
      <BranchContext.Provider value={{ currentBranch, modules, moduleAccess: moduleAccess || {} }}>
        <CompanyInfoContext.Provider value={parentContext}>
          {children}
        </CompanyInfoContext.Provider>
      </BranchContext.Provider>
    </BranchAssistantProvider>
  )
}

export const ReusableBranchSidebar = ({ children }) => {
  const { currentBranch, modules } = useContext(BranchContext)
  const { info } = useContext(CompanyInfoContext)
  const assistant = useBranchAssistant()

  return (
    <SidebarProvider className="relative">
        <BranchSidebar company={info} modules={modules} onAssistantClick={assistant?.onToggle} />

        <SidebarInset className="h-svh overflow-hidden static">
          <div className="flex flex-col h-full">
            <div className="h-12 border-b border-border">
              <BranchHeader />
            </div>

            {/* Accounting status strip. Shows only inside the Accounting module, and only when there is something to say. */}
            <GoLiveBanner />

            <div className={`relative min-h-0 grow bg-background ${assistant?.isOpen ? "overflow-hidden" : "overflow-y-auto p-2"}`}>
              <div className="min-h-full">
                {currentBranch ? children : null}
              </div>
              <BranchAssistantOverlay />
            </div>
          </div>
        </SidebarInset>
    </SidebarProvider>
  )
}