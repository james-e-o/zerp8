import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Boxes, CircleDollarSign, PackageCheck, ShoppingCart, Warehouse } from "lucide-react";
import JoinTeamForm from "@/components/landing/join-team-form";
import PublicHeader from "@/components/public-header";

const modules = [
  { name: "Products", detail: "Keep one shared product catalogue.", icon: Boxes, price: "Free" },
  { name: "Procurement", detail: "Organize purchase requests and orders.", icon: ShoppingCart, price: "Free" },
  { name: "Sales", detail: "Manage sales and order fulfilment.", icon: PackageCheck, price: "Free" },
  { name: "Inventory", detail: "Track stock across your branches.", icon: Warehouse, price: "Free" },
  { name: "Accounting", detail: "Connect financial work to operations.", icon: CircleDollarSign, price: "Paid" },
];

// Add a new person here and their card appears automatically, two per row.
const team = [
  { name: "James", role: "Owner & CEO", label: "BUILDER", image: "/cruise.png" },
];

export default function AboutPage() {
  return (
    <div className="h-svh w-full overflow-x-hidden overflow-y-auto bg-[#f7f7f4] font-Inter text-[#17192a] antialiased">
      <PublicHeader activePage="about" />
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
            {/* Team members: always two per row */}
            <div className="grid grid-cols-2 content-start gap-4">
              {team.map((member) => (
                <article key={member.name} className="flex aspect-square flex-col items-center justify-center border border-[#e3e2e8] bg-white p-3 text-center">
                  <Image
                    src={member.image}
                    alt={member.name}
                    width={192}
                    height={192}
                    className="mb-3 size-20 shrink-0 rounded-full object-cover object-top sm:size-24"
                  />
                  <p className="mb-1 mt-0 text-[9px] font-bold tracking-[0.11em] text-[#8a8d98]">{member.label}</p>
                  <h3 className="m-0 text-base font-semibold tracking-tight">{member.name}</h3>
                  <p className="m-0 text-[11px] text-[#777b88]">{member.role}</p>
                </article>
              ))}
            </div>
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