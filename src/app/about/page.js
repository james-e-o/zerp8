import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Boxes, CircleDollarSign, Menu, PackageCheck, ShoppingCart, Warehouse, X } from "lucide-react";
import ThemeToggle from "@/components/theme-toggle";
import JoinTeamForm from "@/components/landing/join-team-form";

const modules = [
  { name: "Products", detail: "Keep one shared product catalogue.", icon: Boxes, price: "Free" },
  { name: "Procurement", detail: "Organize purchase requests and orders.", icon: ShoppingCart, price: "Free" },
  { name: "Sales", detail: "Manage sales and order fulfilment.", icon: PackageCheck, price: "Free" },
  { name: "Inventory", detail: "Track stock across your branches.", icon: Warehouse, price: "Free" },
  { name: "Accounting", detail: "Connect financial work to operations.", icon: CircleDollarSign, price: "Paid" },
];

export default function AboutPage() {
  return (
    <div className="h-svh w-full overflow-x-hidden overflow-y-auto bg-[#f7f7f4] font-Inter text-[#17192a] antialiased">
      <header className="sticky top-0 z-40 border-b border-[#17192a]/[0.08] bg-[#f7f7f4]/95 backdrop-blur-md">
        <div className="mx-auto flex h-[68px] w-[calc(100%-36px)] max-w-[1240px] items-center justify-between sm:h-[72px] sm:w-[calc(100%-64px)]">
          <Link href="/" aria-label="wipify home" className="inline-flex shrink-0 items-center gap-2 text-lg font-semibold tracking-tight">
            <Image src="/wiplee-logo.png?v=2" alt="" width={42} height={36} priority className="h-9 w-auto object-contain" />
            <span>wipify</span>
          </Link>
          <nav aria-label="Main navigation" className="hidden items-center gap-5 text-[12px] font-medium text-[#565a6b] xl:flex">
            <Link className="transition-colors hover:text-[#5148e5]" href="/#product">Product</Link>
            <Link className="transition-colors hover:text-[#5148e5]" href="/#solutions">Solutions</Link>
            <Link className="transition-colors hover:text-[#5148e5]" href="#features">Features</Link>
            <Link className="transition-colors hover:text-[#5148e5]" href="#team">Team</Link>
            <Link aria-current="page" className="font-semibold text-[#5148e5]" href="/about">About</Link>
            <Link className="transition-colors hover:text-[#5148e5]" href="/pricing">Pricing</Link>
            <Link className="transition-colors hover:text-[#5148e5]" href="/faqs">FAQs</Link>
            <Link className="transition-colors hover:text-[#5148e5]" href="/docs">Docs</Link>
          </nav>
          <div className="hidden items-center gap-4 xl:flex">
            <ThemeToggle />
            <Link className="text-[12px] font-medium text-[#565a6b] hover:text-[#5148e5]" href="/accounts/login">Log in</Link>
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
                <Link className="rounded px-3 py-3 text-xs hover:bg-[#f6f5fb]" href="/#product">Product</Link>
                <Link className="rounded px-3 py-3 text-xs hover:bg-[#f6f5fb]" href="/#solutions">Solutions</Link>
                <Link className="rounded px-3 py-3 text-xs hover:bg-[#f6f5fb]" href="#features">Features</Link>
                <Link className="rounded px-3 py-3 text-xs hover:bg-[#f6f5fb]" href="#team">Team</Link>
                <Link className="rounded px-3 py-3 text-xs font-semibold text-[#5148e5] hover:bg-[#f6f5fb]" href="/about">About</Link>
                <Link className="rounded px-3 py-3 text-xs hover:bg-[#f6f5fb]" href="/pricing">Pricing</Link>
                <Link className="rounded px-3 py-3 text-xs hover:bg-[#f6f5fb]" href="/faqs">FAQs</Link>
                <Link className="rounded px-3 py-3 text-xs hover:bg-[#f6f5fb]" href="/docs">Docs</Link>
                <Link className="rounded px-3 py-3 text-xs hover:bg-[#f6f5fb]" href="/accounts/login">Log in</Link>
                <Link className="mt-1 flex items-center justify-between rounded bg-[#17192a] px-3 py-3 text-xs font-semibold text-white" href="/accounts/signup">
                  Get started <ArrowRight size={14} />
                </Link>
              </nav>
            </details>
          </div>
        </div>
      </header>
      <main>
        <section className="px-5 pb-14 pt-14 sm:px-8 sm:pb-20 sm:pt-20">
          <div className="mx-auto max-w-[1120px]">
            <p className="text-[10px] font-bold tracking-[0.13em] text-[#5148e5]">ABOUT wipify</p>
            <div className="mt-5 grid gap-5 md:grid-cols-[1.1fr_0.7fr] md:items-end md:gap-16">
              <h1 className="m-0 max-w-[700px] text-[clamp(42px,7vw,68px)] font-medium leading-[1.02] tracking-[-0.07em]">
                The work behind your business, <span className="text-[#5148e5]">working together.</span>
              </h1>
              <p className="m-0 max-w-[410px] text-[13px] leading-7 text-[#666b7d]">
                wipify brings products, procurement, inventory, sales, and accounting into one connected place, helping growing teams keep everyday operations clear.
              </p>
            </div>
            <a href="#team" className="mt-7 inline-flex items-center gap-2 text-[12px] font-semibold text-[#5148e5] hover:text-[#4038cc]">
              Meet the team <ArrowRight size={15} />
            </a>
          </div>
        </section>

        <section id="features" aria-labelledby="features-heading" className="border-y border-[#e7e7e2] bg-white px-5 py-14 sm:px-8 sm:py-16">
          <div className="mx-auto max-w-[1120px]">
            <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[9px] font-bold tracking-[0.11em] text-[#8a8d98]">FEATURES &amp; MODULES</p>
                <h2 id="features-heading" className="mb-0 mt-2 text-3xl font-medium tracking-[-0.05em] sm:text-4xl">Tools for the whole workflow.</h2>
              </div>
              <p className="m-0 max-w-[350px] text-[11px] leading-5 text-[#777b88]">Start with the commerce tools. Add accounting when your business needs it.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {modules.map(({ name, detail, icon: Icon, price }) => (
                <article key={name} className="flex min-h-[170px] flex-col border border-[#e9e9ed] bg-[#fbfbfd] p-4">
                  <div className="flex items-center justify-between">
                    <span className="grid size-9 place-items-center rounded bg-[#f0efff] text-[#5148e5]"><Icon size={18} /></span>
                    <span className={`rounded px-2 py-1 text-[9px] font-semibold ${price === "Free" ? "bg-emerald-50 text-emerald-800" : "bg-[#f0efff] text-[#5148e5]"}`}>{price}</span>
                  </div>
                  <h3 className="mb-1 mt-5 text-[13px] font-semibold">{name}</h3>
                  <p className="m-0 text-[10px] leading-5 text-[#777b88]">{detail}</p>
                </article>
              ))}
            </div>
            <p className="mb-0 mt-5 text-[10px] text-[#777b88]"><span className="font-semibold text-[#5148e5]">In progress</span> · We are testing more ways to support your business. More modules are on the way.</p>
          </div>
        </section>

        <section id="team" aria-labelledby="team-heading" className="mx-auto w-full max-w-[1120px] px-5 py-14 sm:px-8 sm:py-20">
          <div className="mb-8 max-w-[550px]">
            <p className="text-[9px] font-bold tracking-[0.11em] text-[#8a8d98]">THE PEOPLE BEHIND wipify</p>
            <h2 id="team-heading" className="mb-2 mt-2 text-3xl font-medium tracking-[-0.05em] sm:text-4xl">A small team, building with you.</h2>
            <p className="m-0 text-[12px] leading-6 text-[#666b7d]">Meet the people building wipify.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <article className="flex min-h-[220px] items-center gap-5 border border-[#e3e2e8] bg-white p-5 sm:gap-7 sm:p-7">
              <Image
                src="/cruise.png"
                alt="James"
                width={160}
                height={180}
                className="h-36 w-28 shrink-0 rounded object-cover object-center sm:h-44 sm:w-36"
              />
              <div>
                <p className="mb-2 text-[9px] font-bold tracking-[0.11em] text-[#8a8d98]">FOUNDER</p>
                <h3 className="mb-1 mt-0 text-xl font-semibold tracking-tight">James</h3>
                <p className="m-0 text-[11px] text-[#777b88]">Owner &amp; CEO</p>
              </div>
            </article>
            <article className="flex min-h-[220px] flex-col justify-center border border-dashed border-[#d6d4e4] bg-white p-5 sm:p-7">
              <div className="mb-4 grid size-11 place-items-center rounded-full bg-[#f0efff] text-[#5148e5]">
                <span aria-hidden="true" className="text-2xl leading-none">+</span>
              </div>
              <h3 className="mb-1 mt-0 text-base font-semibold">Join our team</h3>
              <p className="mb-4 mt-0 max-w-[380px] text-[11px] leading-5 text-[#777b88]">We are currently testing. You can join us; you can join our team.</p>
              <JoinTeamForm />
            </article>
          </div>
        </section>
      </main>
      <footer className="bg-[#151728] px-5 py-6 text-white sm:px-8">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-4">
          <Link href="/" className="text-sm font-semibold tracking-tight">wipify</Link>
          <p className="m-0 text-[10px] text-[#a8a9b5]">Connected tools for growing businesses.</p>
          <Link href="/pricing" className="text-[10px] text-[#d6d5e2] hover:text-white">View pricing <ArrowRight className="ml-1 inline" size={13} /></Link>
        </div>
      </footer>
    </div>
  );
}
