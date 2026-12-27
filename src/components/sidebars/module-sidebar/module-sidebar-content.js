"use client"

import Image from "next/image"
import { ArrowLeftRight, BadgeDollarSign, FileDiff,PackageMinus,PackagePlus, BarChart3, Boxes, Building2,Store, Building, ClipboardCheck, ClipboardList, CreditCard, FileText, FilePlus, FileStack, FolderTree, Home, LayoutTemplate, List, ListFilter, Lock, PackageCheck, PackageSearch, Palette, Plus, Receipt, Settings2, ShoppingCart, SlidersHorizontal, Tags, Undo2, Truck, Warehouse, Users,
} from "lucide-react"
import { useParams, usePathname } from "next/navigation"
import { SidebarContent, SidebarGroup, SidebarMenu, useSidebar } from "@/components/ui/sidebar"
import { NoCollapsibleButton } from "./module-sidebar"

const ICONS = { BarChart3, ArrowLeftRight,PackageMinus,PackagePlus, Boxes, BadgeDollarSign, FileDiff, Building2, Store, Building, ClipboardCheck, ClipboardList, CreditCard, FileText, FilePlus, FileStack, FolderTree, Home, LayoutTemplate, List, ListFilter, Lock, PackageCheck, PackageSearch, Palette, Plus, Receipt, Settings2, ShoppingCart, SlidersHorizontal, Tags, Truck, Undo2, Users, Warehouse,}

const MODULE_IMAGES = {
  accounting: "/accounting.png",
  procurement: "/purchases.png",
  purchases: "/purchases.png",
  sales: "/sales.png",
  inventory: "/inventory.png",
  product: "/products.png",
  products: "/products.png",
}

export default function ModuleSidebarContent({ title, items = [], basePath = "", company, branch }) {
  const params = useParams()
  const pathname = usePathname()
  const { open } = useSidebar()
  const moduleImage = MODULE_IMAGES[title?.trim().toLowerCase()]

  const isActive = (href, exact = false) => exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)

  const hasBranch = Boolean(params.branchId)
  const moduleDisplayTitle = hasBranch ? title : `Company ${title}`
  const dashboardPath = hasBranch
    ? `/dashboard/company/${params.companyId}/branches/${params.branchId}`
    : `/dashboard/company/${params.companyId}`

  return (
    <SidebarContent className="bg-armylight text-sm text-zinc-100">
      <SidebarGroup>
        <SidebarMenu>
          <NoCollapsibleButton
            url={dashboardPath}
            title="Dashboard"
            icon={Building}
            iconClass="text-core"
            active={pathname === dashboardPath}
            name={hasBranch ? `${branch?.name || "Branch"} Dashboard` : `${company?.name || "Company"} Dashboard`}
          />

          {title && (moduleImage || open) && (
            <div
              className={`flex items-center justify-center rounded-sm bg-core_light ${
                open ? "my-3 mx-2 w-fit gap-2 px-4 py-1.5" : "my-0.5 -mx-1 size-10 p-2"
              }`}
            >
              {moduleImage && (
                <Image
                  src={moduleImage}
                  alt=""
                  aria-hidden="true"
                  width={24}
                  height={24}
                  className="h-6 w-6 shrink-0 object-contain"
                />
              )}
              {open && (
                <span className="text-xs font-semibold tracking-wide text-core">
                  {moduleDisplayTitle.toUpperCase()}
                </span>
              )}
            </div>
          )}

          {(items || []).map((item) => {
            const href = item.path === "" ? basePath : item.path === "/" ? basePath : `${basePath}${item.path}`.replace(/\/+/g, "/")
            const Icon = typeof item.icon === "string" ? ICONS[item.icon] || List : item.icon

            return (
              <NoCollapsibleButton
                key={item.label}
                url={href}
                title={item.label}
                icon={Icon}
                active={isActive(href, item.path === "")}
                name={item.label}
              />
            )
          })}
        </SidebarMenu>
      </SidebarGroup>
    </SidebarContent>
  )
}
