"use client";

import { usePathname, useParams } from "next/navigation";
import { useContext } from "react";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { CompanyInfoContext } from "@/app/dashboard/company/[companyId]/companyInfoProvider";
import ChatHeaderActions from "@/components/chat/chat-header-actions";
import NotificationBell from "@/components/notifications/notification-bell";
import HeaderBreadcrumbs from "@/components/header-breadcrumbs";

export default function CompanyHeader({ children }) {
  const pathname = usePathname();
  const params = useParams();
  const { info } = useContext(CompanyInfoContext);

  const companyId = params?.companyId;
  const baseCompany = `/dashboard/company/${companyId}`;
  const segments = pathname.split("/").filter(Boolean);
  const companyIndex = segments.indexOf("company");
  const subSegments = companyIndex >= 0 ? segments.slice(companyIndex + 2) : [];

  const items = [
    { label: "Dashboard", href: "/dashboard" },
    { label: info?.slug || companyId, href: baseCompany },
    ...subSegments.map((segment, i) => ({
      label: segment,
      href: `${baseCompany}/${subSegments.slice(0, i + 1).join("/")}`,
    })),
  ];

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