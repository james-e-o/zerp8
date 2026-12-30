"use client";

import { usePathname, useParams } from "next/navigation";
import { useContext } from "react";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { BranchContext } from "@/app/dashboard/company/[companyId]/branches/[branchId]/branchContext";
import { CompanyInfoContext } from "@/app/dashboard/company/[companyId]/companyInfoProvider";
import ChatHeaderActions from "@/components/chat/chat-header-actions";
import NotificationBell from "@/components/notifications/notification-bell";
import HeaderBreadcrumbs from "@/components/header-breadcrumbs";

export default function ModuleHeader({ title, children }) {
  const pathname = usePathname();
  const params = useParams();
  const info = useContext(CompanyInfoContext)?.info;
  const currentBranch = useContext(BranchContext)?.currentBranch;

  const companyId = params?.companyId;
  const branchId = params?.branchId;
  const segments = pathname.split("/").filter(Boolean);
  const modulesIndex = segments.indexOf("modules");
  const accountingIndex = !branchId ? segments.indexOf("accounting") : -1;
  const moduleSlug =
    modulesIndex >= 0 ? segments[modulesIndex + 1] : accountingIndex >= 0 ? "accounting" : "";

  const baseCompany = `/dashboard/company/${companyId}`;
  const baseBranch = `${baseCompany}/branches/${branchId}`;
  const baseModule =
    modulesIndex >= 0
      ? `${baseBranch}/modules/${moduleSlug}`
      : accountingIndex >= 0
        ? `${baseCompany}/accounting`
        : baseBranch;

  const items = [
    { label: "Dashboard", href: "/dashboard" },
    { label: info?.slug || companyId, href: baseCompany },
  ];

  if (branchId) {
    items.push({ label: currentBranch?.slug || currentBranch?.name || branchId, href: baseBranch });
  }

  if (moduleSlug) {
    // `title` renames the module's own crumb only, never the sub-pages.
    items.push({ label: title || moduleSlug.replace(/-/g, " "), href: baseModule });

    const start = modulesIndex >= 0 ? modulesIndex + 2 : accountingIndex + 1;
    for (let i = start; i < segments.length; i++) {
      items.push({
        label: segments[i].replace(/-/g, " "),
        href: `${baseModule}/${segments.slice(start, i + 1).join("/")}`,
      });
    }
  }

  return (
    <header className="flex h-12 w-full items-center justify-between gap-2 border-b px-4">
      <div className="flex min-w-0 items-center gap-2">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
        <HeaderBreadcrumbs items={items} />
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {children}
        <NotificationBell companyId={companyId} />
        <ChatHeaderActions companyId={companyId} />
      </div>
    </header>
  );
}