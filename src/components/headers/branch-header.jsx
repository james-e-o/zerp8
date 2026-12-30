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

export default function BranchHeader({ children }) {
  const pathname = usePathname();
  const params = useParams();
  const { currentBranch } = useContext(BranchContext);
  const { info } = useContext(CompanyInfoContext);

  const companyId = params?.companyId;
  const branchId = params?.branchId;
  const baseCompany = `/dashboard/company/${companyId}`;
  const segments = pathname.split("/").filter(Boolean);

  const items = [
    { label: "Dashboard", href: "/dashboard" },
    { label: info?.slug || companyId, href: baseCompany },
  ];

  // Adds one crumb for each segment from `start` onwards, under `base`.
  const addFrom = (start, base) => {
    for (let i = start; i < segments.length; i++) {
      items.push({ label: segments[i], href: `${base}/${segments.slice(start, i + 1).join("/")}` });
    }
  };

  if (segments.includes("branches") && currentBranch && branchId) {
    const branchBase = `${baseCompany}/branches/${branchId}`;
    items.push({ label: currentBranch.slug || currentBranch.name, href: branchBase });

    const modulesIndex = segments.indexOf("modules");
    if (modulesIndex >= 0) {
      const moduleSlug = segments[modulesIndex + 1];
      const moduleBase = `${branchBase}/modules/${moduleSlug}`;
      items.push({ label: moduleSlug, href: moduleBase });
      addFrom(modulesIndex + 2, moduleBase);
    } else {
      addFrom(segments.indexOf("branches") + 2, branchBase);
    }
  } else if (segments.indexOf("company") >= 0) {
    addFrom(segments.indexOf("company") + 2, baseCompany);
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