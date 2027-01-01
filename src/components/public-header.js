import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import ThemeToggle from "@/components/theme-toggle";

const navLinks = [
  { label: "Product", href: "/#product", homeHref: "#product" },
  { label: "Solutions", href: "/#solutions", homeHref: "#solutions" },
  { label: "Features", href: "#features", homeHref: "#features", aboutHref: "/about#features" },
  { label: "Team", href: "#team", aboutHref: "/about#team" },
  { label: "About", href: "/about", page: "about" },
  { label: "Pricing", href: "/pricing", page: "pricing" },
  { label: "Docs", href: "/docs" },
];

export default function PublicHeader({ activePage }) {
  const links = navLinks.map((link) => ({
    ...link,
    href: activePage === "about"
      ? link.href
      : activePage === "home"
        ? link.homeHref || link.aboutHref || link.href
        : link.aboutHref || link.href,
  }));

  return (
    <header className="sticky top-0 z-40 border-b border-[#17192a]/[0.08] bg-[#f7f7f4]/95 backdrop-blur-md">
      <div className="mx-auto flex h-[68px] w-[calc(100%-36px)] max-w-[1240px] items-center justify-between sm:h-[72px] sm:w-[calc(100%-64px)]">
        <Link href="/" aria-label="wipify home" className="inline-flex shrink-0 items-center gap-2 text-lg font-semibold tracking-tight">
          <Image src="/wiplee-logo.png" alt="" width={38} height={38} priority className="h-8 w-8 object-contain" />
          <span>wipify</span>
        </Link>
        <nav aria-label="Main navigation" className="hidden items-center gap-5 text-[12px] font-medium text-[#565a6b] xl:flex">
          {links.map(({ label, href, page }) => (
            <Link
              key={label}
              aria-current={activePage === page ? "page" : undefined}
              className={`transition-colors hover:text-[#5148e5] ${
                activePage === page ? "font-semibold text-[#5148e5]" : ""
              }`}
              href={href}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-4 xl:flex">
          <ThemeToggle />
          <Link className="text-[12px] font-medium text-[#565a6b] hover:text-[#5148e5]" href="/accounts/login">
            Log in
          </Link>
          <Link className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[#17192a] px-4 text-[12px] font-semibold text-white transition-colors hover:bg-[#5148e5]" href="/accounts/signup">
            Get started <ArrowRight size={14} />
          </Link>
        </div>
        <div className="flex items-center gap-2 xl:hidden">
          <ThemeToggle />
          <details className="group relative">
            <summary aria-label="Toggle navigation menu" className="grid size-10 cursor-pointer list-none place-items-center rounded border border-[#e0dfe5] [&::-webkit-details-marker]:hidden">
              <Menu className="group-open:hidden" size={18} />
              <X className="hidden group-open:block" size={18} />
            </summary>
            <nav aria-label="Mobile navigation" className="absolute right-0 top-12 hidden w-[min(300px,calc(100vw-36px))] flex-col rounded-md border border-[#e4e3e8] bg-white p-2 shadow-xl group-open:flex">
              {links.map(({ label, href, page }) => (
                <Link
                  key={label}
                  aria-current={activePage === page ? "page" : undefined}
                  className={`rounded px-3 py-3 text-xs hover:bg-[#f6f5fb] ${
                    activePage === page ? "font-semibold text-[#5148e5]" : ""
                  }`}
                  href={href}
                >
                  {label}
                </Link>
              ))}
              <Link className="rounded px-3 py-3 text-xs hover:bg-[#f6f5fb]" href="/accounts/login">
                Log in
              </Link>
              <Link className="mt-1 flex items-center justify-between rounded bg-[#17192a] px-3 py-3 text-xs font-semibold text-white" href="/accounts/signup">
                Get started <ArrowRight size={14} />
              </Link>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
