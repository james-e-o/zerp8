"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useState } from "react";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbSeparator,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbEllipsis,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";

// Also matches a UUID whose hyphens were swapped for spaces in the label.
const UUID_RE = /^[0-9a-f]{8}([- ])[0-9a-f]{4}\1[0-9a-f]{4}\1[0-9a-f]{4}\1[0-9a-f]{12}$/i;

function useMediaQuery(query) {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);

  return matches;
}

export default function HeaderBreadcrumbs({ items }) {
  const pathname = usePathname();
  const isMobile = useMediaQuery("(max-width: 639px)");
  const isTiny = useMediaQuery("(max-width: 359px)");

  // Never end the trail on a UUID. UUIDs in the middle stay.
  const trail = [...items];
  while (trail.length > 1 && UUID_RE.test(String(trail[trail.length - 1].label))) {
    trail.pop();
  }

  const first = trail[0];
  const last = trail[trail.length - 1];

  let visible = trail;
  if (isTiny && trail.length > 1) {
    visible = [{ hidden: trail.slice(0, -1) }, last];
  } else if (isMobile && trail.length > 2) {
    visible = [first, { hidden: trail.slice(1, -1) }, last];
  }

  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap gap-1 text-xs sm:gap-1.5 sm:text-sm">
        {visible.map((item, i) => (
          <Fragment key={item.href ?? "more"}>
            {i > 0 && <BreadcrumbSeparator />}
            <BreadcrumbItem className="min-w-0">
              {item.hidden ? (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    className="flex items-center rounded-sm"
                    aria-label="Show more pages"
                  >
                    <BreadcrumbEllipsis className="size-6" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    {item.hidden.map((link) => (
                      <DropdownMenuItem key={link.href} asChild>
                        <Link href={link.href} className="capitalize">
                          {link.label}
                        </Link>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : item.href === pathname ? (
                // Only the page you are on is unclickable.
                <BreadcrumbPage className="truncate capitalize">{item.label}</BreadcrumbPage>
              ) : (
                <BreadcrumbLink asChild>
                  <Link href={item.href} className="truncate capitalize">
                    {item.label}
                  </Link>
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}