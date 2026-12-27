"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// tabs: [{ label: "All", value: "all" }, { label: "Unpaid", value: "unpaid" }]
export default function TabNav({ tabs, basePath, defaultValue = "all", currentValue, onValueChange, ariaLabel }) {
  const pathname = usePathname() || "";
  const controlled = typeof onValueChange === "function";
  const current = controlled
    ? currentValue
    : pathname === basePath
      ? defaultValue
      : pathname.slice(basePath.length + 1).split("/")[0];

  return (
    <nav
      className="flex h-9 shrink-0 items-center gap-1.5 overflow-x-auto overflow-y-hidden border-line pb-2.5"
      role={controlled ? "tablist" : undefined}
      aria-label={controlled ? ariaLabel : undefined}
    >
      {tabs.map((tab) => {
        const value = tab.path || tab.value || "all";
        const active = current === value;
        const href = controlled ? null : value === "all" ? basePath : `${basePath}/${value}`;
        const className = `relative flex min-w-max cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
          active
            ? "bg-core text-white border-core/20"
            : "bg-white text-muted-foreground border-border hover:bg-muted"
        }`;

        return controlled ? (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onValueChange(value)}
            className={className}
          >
            {tab.label}
          </button>
        ) : (
          <Link key={tab.value} href={href} className={className}>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
