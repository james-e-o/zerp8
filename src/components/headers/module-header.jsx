"use client";

import Link from "next/link";
import { usePathname, useParams } from "next/navigation";
import { useContext, useEffect, useState } from "react";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbSeparator,
  BreadcrumbLink,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { CompanyInfoContext } from "@/app/dashboard/company/[companyId]/companyInfoProvider";
import { BranchContext } from "@/app/dashboard/company/[companyId]/branches/[branchId]/branchContext";
import ChatHeaderActions from "@/components/chat/chat-header-actions";
import NotificationBell from "@/components/notifications/notification-bell";

export default function ModuleHeader({ title, children }) {
  const pathname = usePathname();
  const params = useParams();
  const [isSmallScreen, setIsSmallScreen] = useState(false);

  const companyContext = useContext(CompanyInfoContext);
  const info = companyContext?.info;
  const branchContext = useContext(BranchContext);
  const currentBranch = branchContext?.currentBranch;

  useEffect(() => {
    const checkScreen = () => setIsSmallScreen(window.innerWidth < 640);
    checkScreen();
    window.addEventListener("resize", checkScreen);
    return () => window.removeEventListener("resize", checkScreen);
  }, []);

  const segments = pathname.split("/").filter(Boolean);
  // Now:  /dashboard/company/<companyId>/branches/<branchId>/modules/<module>/...
  //
  // FIXED: companyId and branchId were read from fixed segment positions (segments[3],
  // segments[5]). Removing the username from the URL shifted every position by one, so the
  // company id became the word "branches" and the breadcrumb links were wrong. They now come
  // from the route params.
  const companyId = params?.companyId;
  const branchId = params?.branchId;
  const modulesIndex = segments.indexOf("modules");
  const companyAccountingIndex = !branchId ? segments.indexOf("accounting") : -1;
  const moduleIndex = modulesIndex >= 0 ? modulesIndex : companyAccountingIndex;
  const moduleSlug = modulesIndex >= 0
    ? segments[modulesIndex + 1]
    : companyAccountingIndex >= 0
      ? "accounting"
      : "";

  const companyLabel = info?.slug || companyId;
  const branchLabel = currentBranch?.slug || currentBranch?.name || branchId;

  // `title` is a display override for the MODULE's own breadcrumb entry only
  // (e.g. "sales" -> "Sales"). It must never bleed into whatever the actual
  // last URL segment is (e.g. "customers").
  const moduleLabel = title || (moduleSlug ? moduleSlug.replace(/-/g, " ") : "");

  const baseCompany = `/dashboard/company/${companyId}`;
  const baseBranch = `${baseCompany}/branches/${branchId}`;
  const baseModule = modulesIndex >= 0
    ? `${baseBranch}/modules/${moduleSlug}`
    : companyAccountingIndex >= 0
      ? `${baseCompany}/accounting`
      : baseBranch;
  const subrouteStartIndex = modulesIndex >= 0 ? modulesIndex + 2 : companyAccountingIndex + 1;

  const breadcrumbItems = [
    { label: "Dashboard", href: `/dashboard` },
    { label: companyLabel, href: baseCompany },
    ...(branchId ? [{ label: branchLabel, href: baseBranch }] : []),
    ...(moduleSlug ? [{ label: moduleLabel, href: baseModule }] : []),
  ];

  // Sub-routes beneath the module (e.g. "customers") each get their own breadcrumb entry.
  if (moduleSlug) {
    for (let i = subrouteStartIndex; i < segments.length; i++) {
      const subLabel = segments[i].replace(/-/g, " ");
      const subPath = segments.slice(subrouteStartIndex, i + 1).join("/");
      breadcrumbItems.push({ label: subLabel, href: `${baseModule}/${subPath}` });
    }
  }

  const collapsedItems =
    isSmallScreen && breadcrumbItems.length > 3
      ? [
          breadcrumbItems[0],
          { label: "..." },
          breadcrumbItems[breadcrumbItems.length - 2],
          breadcrumbItems[breadcrumbItems.length - 1],
        ]
      : breadcrumbItems;

  return (
    <header className="flex h-12 w-full justify-between items-center gap-2 border-b px-4">
      <div className="flex items-center gap-2 min-w-0">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />

        <Breadcrumb>
          <BreadcrumbList className="flex items-center gap-1 text-xs sm:text-sm truncate">
            {collapsedItems.map((item, index) => {
              if (item.label === "...") {
                return (
                  <div key={`ellipsis-${index}`} className="flex items-center">
                    <BreadcrumbSeparator className="mx-1" />
                    <span className="text-muted-foreground">…</span>
                  </div>
                );
              }

              const isLast = index === collapsedItems.length - 1;

              return (
                <div key={`${item.href ?? item.label}-${index}`} className="flex items-center">
                  {index > 0 && <BreadcrumbSeparator className="mx-1" />}
                  {isLast ? (
                    <BreadcrumbItem>
                      <BreadcrumbPage className="capitalize">{item.label}</BreadcrumbPage>
                    </BreadcrumbItem>
                  ) : (
                    <BreadcrumbItem>
                      <BreadcrumbLink asChild>
                        <Link href={item.href} className="capitalize">
                          {item.label}
                        </Link>
                      </BreadcrumbLink>
                    </BreadcrumbItem>
                  )}
                </div>
              );
            })}
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <div className="flex items-center gap-2">
        {children}
        <NotificationBell companyId={companyId} />
        <ChatHeaderActions companyId={companyId} />
      </div>
    </header>
  );
}