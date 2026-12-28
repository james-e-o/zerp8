"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar"
import { LogOut, ChevronsUpDown, Building, Home } from "lucide-react"
import supabase from "../../../config/supabaseClient"
import { toast } from "sonner"
import { ThemeSettingsDialog, ThemeSettingsMenuItem } from "@/components/theme-settings-menu-item"
import { useParams } from "next/navigation"

export function BranchSidebarFooterUser({ user, companyId, company, branch }) {
  const [themeSettingsOpen, setThemeSettingsOpen] = useState(false)
  const { isMobile } = useSidebar()
  const router = useRouter()
  const params = useParams()
  const currentCompanyId = companyId || params.companyId
  const currentBranchId = branch?.id || branch?.branch_id || params.branchId

  const entityName = branch?.name?.trim() || company?.name?.trim() || "Branch"
  const entityInitial = branch?.isheadoffice ? "HO" : entityName.charAt(0).toUpperCase()

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut()
      toast.success("Logged out successfully")
      router.push("/accounts/login")
    } catch (err) {
      console.error("Logout error:", err)
      toast.error("Failed to log out")
    }
  }

  return (
    <SidebarMenu className="text-zinc-900">
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" variant="ghost" className="sidebar-footer-trigger data-[state=open]:bg-transparent cursor-pointer data-[state=open]:border-0 border-0 hover:bg-transparent hover:text-zinc-700 data-[state=open]:text-black">
              <Avatar className="items-center border inline-flex rounded-full size-7 justify-center">
                <AvatarFallback className="rounded-lg text-base text-core font-bold uppercase">{entityInitial}</AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-xs leading-tight">
                <span className="truncate font-semibold">{entityName}</span>
              </div>
              <ChevronsUpDown className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg" side={isMobile ? "bottom" : "right"} align="end" sideOffset={4}>
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                <Avatar className="h-8 w-8 rounded-lg">
                  <AvatarFallback className="rounded-lg font-semibold text-core uppercase">{entityInitial}</AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">{entityName}</span>
                  <span className="truncate text-xs">{user?.email}</span>
                </div>
              </div>
            </DropdownMenuLabel>

            <DropdownMenuSeparator className="text-army" />
            <DropdownMenuGroup>
              {currentBranchId && (
                <DropdownMenuItem onSelect={() => router.push(`/dashboard/company/${currentCompanyId}/branches/${currentBranchId}`)}>
                  <Building className="size-4 text-army" />
                  <span>{branch?.name?.trim() ? `${branch.name.trim()} Dashboard` : "Branch Dashboard"}</span>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => router.push(`/dashboard/company/${currentCompanyId}`)}>
                <Home className="size-4 text-army" />
                <span>Company Dashboard</span>
              </DropdownMenuItem>
            </DropdownMenuGroup>

            <DropdownMenuSeparator className="text-army" />
            <ThemeSettingsMenuItem onSelect={() => setThemeSettingsOpen(true)} />
            <DropdownMenuSeparator className="text-army" />
            <DropdownMenuItem onClick={handleLogout}>
              <LogOut className="size-4 text-army" />
              <span>Log out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <ThemeSettingsDialog open={themeSettingsOpen} onOpenChange={setThemeSettingsOpen} />
      </SidebarMenuItem>
    </SidebarMenu>
  )
}