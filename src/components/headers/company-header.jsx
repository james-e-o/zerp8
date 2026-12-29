"use client";
import Link from "next/link";
import { usePathname, useParams } from "next/navigation";
import { useContext } from "react";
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
import ChatHeaderActions from "@/components/chat/chat-header-actions";
import NotificationBell from "@/components/notifications/notification-bell";

export default function CompanyHeader({ children }) {
  const pathname = usePathname();
  const params = useParams();
  const { info } = useContext(CompanyInfoContext); // pull slug from context, not the URL

  const segments = pathname.split("/").filter(Boolean);
  // Now: /dashboard/company/<companyId>/...
  //
  // FIXED: companyId was read from segments[3] and the root was detected with segments.length === 4.
  // Both assumed the username was still in the URL (/users/<u>/company/<id>/...). Without it
  // segments[3] is undefined, so every breadcrumb linked to /dashboard/company/undefined/... and the
  // company root was never recognised. The id now comes from the route params and the sub-segments
  // are found relative to the "company" segment, as in BranchHeader and ModuleHeader.
  const companyId = params?.companyId; // still the raw id — stays in every href
  const companyLabel = info?.slug || companyId; // what actually renders
  const companyIndex = segments.indexOf("company");
  const companySegments = companyIndex >= 0 ? segments.slice(companyIndex + 2) : [];

  const isAtCompanyRoot = companySegments.length === 0;

  return (
    <header className="flex h-12 w-full overflow-x-hidden justify-between items-center gap-2 border-b px-4">
      <div className="flex shrink-0 items-center gap-2">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />

        <Breadcrumb>
          <BreadcrumbList className="flex items-center gap-1">
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href={`/dashboard`}>Dashboard</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>

            <BreadcrumbSeparator />

            {isAtCompanyRoot ? (
              <BreadcrumbItem>
                <BreadcrumbPage className="capitalize">{companyLabel}</BreadcrumbPage>
              </BreadcrumbItem>
            ) : (
              <>
                <BreadcrumbItem>
                  <BreadcrumbLink asChild>
                    <Link href={`/dashboard/company/${companyId}`} className="capitalize">
                      {companyLabel}
                    </Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>

                {companySegments.map((segment, i) => {
                  const href = `/dashboard/company/${companyId}/${companySegments
                    .slice(0, i + 1)
                    .join("/")}`;
                  const isLast = i === companySegments.length - 1;

                  return (
                    <div key={href} className="flex items-center">
                      <BreadcrumbSeparator className="flex items-center mr-1.5 relative " />
                      {isLast ? (
                        <BreadcrumbItem>
                          <BreadcrumbPage className="capitalize">{segment}</BreadcrumbPage>
                        </BreadcrumbItem>
                      ) : (
                        <BreadcrumbItem>
                          <BreadcrumbLink asChild>
                            <Link href={href} className="capitalize">
                              {segment}
                            </Link>
                          </BreadcrumbLink>
                        </BreadcrumbItem>
                      )}
                    </div>
                  );
                })}
              </>
            )}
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