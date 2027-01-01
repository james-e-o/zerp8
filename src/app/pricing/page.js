import Link from 'next/link'
import {
  ArrowRight,
  Boxes,
  Building2,
  Calculator,
  FileText,
  Sparkles,
  Users,
} from 'lucide-react'

import PublicHeader from '@/components/public-header'

const bundles = [
  {
    name: 'Company Core',
    price: 'Free',
    interval: 'to start',
    description: 'The company foundation, with essential capacity included.',
    features: ['One Head Office branch', 'One default warehouse per branch', 'Add capacity as your company grows'],
    icon: Building2,
    featured: false,
  },
  {
    name: 'Core Commerce and Inventory',
    price: '$50',
    interval: 'per covered branch / month',
    description: 'The connected tools for day-to-day branch operations.',
    features: ['Products', 'Procurement', 'Inventory', 'Sales'],
    icon: Boxes,
    featured: true,
  },
  {
    name: 'Accounting',
    price: '$15',
    interval: 'per covered branch / month',
    description: 'Keep branch accounting connected to operational activity.',
    features: ['Head Office included', 'Company Accounting included once a branch is covered'],
    icon: Calculator,
    featured: false,
  },
  {
    name: 'CRM',
    price: '$9',
    interval: 'per covered branch / month',
    description: 'Customer relationship tools for the branches you choose.',
    features: ['Choose which branches are covered', 'Contact capacity is selected separately'],
    icon: Users,
    featured: false,
  },
  {
    name: 'Invoices',
    price: '$5',
    interval: 'per covered branch / month',
    description: 'Add invoicing where your business needs it.',
    features: ['Choose which branches are covered', 'Works alongside your selected modules'],
    icon: FileText,
    featured: false,
  },
  {
    name: 'wipify AI',
    price: '$30',
    interval: 'per company / month',
    description: 'Company-level AI access at one flat monthly price.',
    features: ['Not charged per branch', 'Not included in free trials', 'AI credits are selected separately'],
    icon: Sparkles,
    featured: false,
  },
]

const capacities = [
  {
    name: 'Extra branches',
    price: '$8',
    unit: 'per branch / month',
    detail: 'The first branch is Head Office and is included. Up to 100 branches total.',
  },
  {
    name: 'Staff seats',
    price: '$3',
    unit: 'per seat / month',
    detail: 'Staff seats are paid capacity; no seats are included. Up to 1,000 seats.',
  },
  {
    name: 'Extra warehouses',
    price: '$4',
    unit: 'per warehouse / month',
    detail: 'Each branch’s default warehouse is included. Up to 50 extra warehouses.',
  },
]

const faqs = [
  {
    question: 'How is the total calculated?',
    answer:
      'Bundle prices are added together. Branch-level bundles are multiplied by the branches and future slots you cover. Extra capacity and selected tiers are added separately. The checkout preview shows the complete price before you pay.',
  },
  {
    question: 'Can I change branch coverage during a subscription?',
    answer:
      'You can add coverage during the current period; the change is prorated and keeps the same period end date. Removing coverage or moving it to another branch takes effect at renewal.',
  },
  {
    question: 'What happens when a subscription period ends?',
    answer:
      'There are two days of full access after the end date. After that, the company becomes read-only: existing records remain available to view and export, but they cannot be changed. Nothing is deleted.',
  },
  {
    question: 'Do discounts continue at renewal?',
    answer:
      'A Pioneer discount, when granted, is 50% off for life and is limited to 10 companies. Permanent promo benefits continue at renewal; dated campaigns and seasonal codes do not automatically renew. Seasonal codes apply to a company’s first paid subscription only. Unless stacking is enabled, only the best eligible discount applies.',
  },
  {
    question: 'What is the refund window?',
    answer:
      'Refund requests must be made within 24 hours of payment. A company may receive one refund in a 90-day period; repeat requests may require manual review. Bank-transfer payments, payments that cannot be verified by the payment provider, and payments already refunded are not refundable.',
  },
]

export default function PricingPage() {
  return (
    <div className="h-svh w-full overflow-x-hidden overflow-y-auto bg-[#f7f7f4] font-Inter text-[#17192a] antialiased">
      <PublicHeader activePage="pricing" />

      <main>
        <section className="px-5 pb-12 pt-14 sm:px-8 sm:pb-16 sm:pt-20">
          <div className="mx-auto max-w-[1120px]">
            <p className="text-[10px] font-bold tracking-[0.13em] text-[#5148e5]">PLANS &amp; PRICING</p>
            <div className="mt-5 grid gap-7 md:grid-cols-[1.2fr_0.8fr] md:items-end md:gap-16">
              <h1 className="m-0 max-w-[720px] text-[clamp(42px,7vw,68px)] font-medium leading-[1.02] tracking-[-0.07em]">
                Start with what you need. <span className="text-[#5148e5]">Grow branch by branch.</span>
              </h1>
              <p className="m-0 max-w-[420px] text-[13px] leading-7 text-[#666b7d]">
                One company subscription brings your chosen modules, branch coverage, and capacity together. Add
                the tools you need and see the full price before checkout.
              </p>
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 text-[11px] text-[#666b7d]">
              <span className="font-semibold text-[#17192a]">USD monthly list prices</span>
              <span>Annual plans use the current billing discount</span>
              <span>Final prices are confirmed in the checkout preview</span>
            </div>
          </div>
        </section>

        <section aria-labelledby="bundles-heading" className="border-y border-[#e7e7e2] bg-white px-5 py-12 sm:px-8 sm:py-16">
          <div className="mx-auto max-w-[1120px]">
            <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[9px] font-bold tracking-[0.11em] text-[#8a8d98]">CHOOSE YOUR MODULES</p>
                <h2 id="bundles-heading" className="mb-0 mt-2 text-3xl font-medium tracking-[-0.05em] sm:text-4xl">
                  Clear monthly list prices.
                </h2>
              </div>
              <p className="m-0 max-w-[390px] text-[11px] leading-5 text-[#777b88]">
                Branch-level modules are priced only for the branches you cover. wipify AI is a flat company price.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {bundles.map(({ name, price, interval, description, features, icon: Icon, featured }) => (
                <article
                  key={name}
                  className={`flex min-h-[250px] flex-col border p-4 sm:p-5 ${
                    featured ? 'border-[#5148e5]/40 bg-[#f6f5ff]' : 'border-[#e9e9ed] bg-[#fbfbfd]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`grid size-9 place-items-center rounded ${featured ? 'bg-[#eae8ff] text-[#5148e5]' : 'bg-white text-[#5148e5]'}`}>
                      <Icon size={18} />
                    </span>
                    {featured && (
                      <span className="rounded bg-[#5148e5] px-2 py-1 text-[9px] font-semibold text-white">
                        Core bundle
                      </span>
                    )}
                  </div>
                  <h3 className="mb-1 mt-5 text-[14px] font-semibold">{name}</h3>
                  <p className="m-0 min-h-10 text-[10px] leading-5 text-[#777b88]">{description}</p>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="text-[28px] font-semibold tracking-tight">{price}</span>
                    <span className="text-[10px] text-[#777b88]">{interval}</span>
                  </div>
                  <ul className="mt-4 space-y-2 border-t border-[#e9e9ed] pt-3">
                    {features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2 text-[10px] leading-5 text-[#565a6b]">
                        <span aria-hidden="true" className="mt-[7px] size-1 shrink-0 rounded-full bg-[#5148e5]" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>

            <p className="mb-0 mt-5 text-[10px] leading-5 text-[#777b88]">
              CRM contact capacity and AI credits use selectable tiers. Accounting is $15 per covered branch;
              Head Office is included, and Company Accounting is included once at least one branch is covered.
            </p>
          </div>
        </section>

        <section aria-labelledby="capacity-heading" className="px-5 py-12 sm:px-8 sm:py-16">
          <div className="mx-auto max-w-[1120px]">
            <div className="mb-7 max-w-[580px]">
              <p className="text-[9px] font-bold tracking-[0.11em] text-[#8a8d98]">CAPACITY ADD-ONS</p>
              <h2 id="capacity-heading" className="mb-2 mt-2 text-3xl font-medium tracking-[-0.05em] sm:text-4xl">
                Add room as your team grows.
              </h2>
              <p className="m-0 text-[11px] leading-6 text-[#666b7d]">
                Capacity controls how much your company can have. Coverage controls where each branch-level module
                works. They are separate.
              </p>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              {capacities.map(({ name, price, unit, detail }) => (
                <article key={name} className="border border-[#e3e2e8] bg-white p-4 sm:p-5">
                  <h3 className="m-0 text-[12px] font-semibold">{name}</h3>
                  <p className="mb-1 mt-4 text-2xl font-semibold tracking-tight">{price}</p>
                  <p className="m-0 text-[10px] font-medium text-[#5148e5]">{unit}</p>
                  <p className="mb-0 mt-3 text-[10px] leading-5 text-[#777b88]">{detail}</p>
                </article>
              ))}
            </div>
            <p className="mb-0 mt-4 text-[10px] leading-5 text-[#777b88]">
              Capacity can’t be lowered below what already exists. Reductions take effect at renewal.
            </p>
          </div>
        </section>

        <section aria-labelledby="coverage-heading" className="border-y border-[#e7e7e2] bg-white px-5 py-12 sm:px-8 sm:py-16">
          <div className="mx-auto grid max-w-[1120px] gap-8 md:grid-cols-[0.8fr_1.2fr] md:gap-16">
            <div>
              <p className="text-[9px] font-bold tracking-[0.11em] text-[#8a8d98]">HOW COVERAGE WORKS</p>
              <h2 id="coverage-heading" className="mb-3 mt-2 text-3xl font-medium tracking-[-0.05em] sm:text-4xl">
                Choose where each module works.
              </h2>
              <p className="m-0 text-[11px] leading-6 text-[#666b7d]">
                Each branch-level module must cover at least one branch. You choose the branches during plan setup;
                module pricing follows that coverage.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <article className="border border-[#e9e9ed] bg-[#fbfbfd] p-4">
                <h3 className="m-0 text-[11px] font-semibold">Plan for future branches</h3>
                <p className="mb-0 mt-2 text-[10px] leading-5 text-[#777b88]">
                  Buy extra branch capacity and select empty slots on module cards. Those slots are prepaid; a new
                  branch takes the first available slot and its selected modules.
                </p>
              </article>
              <article className="border border-[#e9e9ed] bg-[#fbfbfd] p-4">
                <h3 className="m-0 text-[11px] font-semibold">Change a plan with clarity</h3>
                <p className="mb-0 mt-2 text-[10px] leading-5 text-[#777b88]">
                  During a period, a plan can grow through a prorated change. Branches can be removed or coverage
                  moved at renewal.
                </p>
              </article>
              <article className="border border-[#e9e9ed] bg-[#fbfbfd] p-4 sm:col-span-2">
                <h3 className="m-0 text-[11px] font-semibold">One company, one subscription period</h3>
                <p className="mb-0 mt-2 text-[10px] leading-5 text-[#777b88]">
                  Your company’s modules and capacity share one subscription and one period end date. Annual billing
                  covers 12 months and uses the current annual discount. When changing a plan, unused time is
                  accounted for in the new period; the checkout preview shows the amount and dates before you confirm.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section aria-labelledby="faq-heading" className="px-5 py-12 sm:px-8 sm:py-16">
          <div className="mx-auto grid max-w-[1120px] gap-8 md:grid-cols-[0.65fr_1.35fr] md:gap-16">
            <div>
              <p className="text-[9px] font-bold tracking-[0.11em] text-[#8a8d98]">BILLING DETAILS</p>
              <h2 id="faq-heading" className="mb-2 mt-2 text-3xl font-medium tracking-[-0.05em] sm:text-4xl">
                Good to know.
              </h2>
              <p className="m-0 text-[11px] leading-6 text-[#666b7d]">
                Eligible companies may have a seven-day free trial. wipify AI is not included in free trials.
                Available discounts and payment options are shown during checkout.
              </p>
            </div>
            <div className="divide-y divide-[#e7e6e7] border-y border-[#e7e6e7]">
              {faqs.map(({ question, answer }) => (
                <details key={question} className="group py-4">
                  <summary className="cursor-pointer list-none text-[12px] font-semibold marker:hidden">
                    {question}
                  </summary>
                  <p className="mb-0 mt-2 max-w-[720px] text-[11px] leading-6 text-[#666b7d]">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#17192a] px-5 py-10 text-white sm:px-8 sm:py-12">
          <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-5">
            <div>
              <p className="m-0 text-[9px] font-bold tracking-[0.11em] text-[#aaa4ff]">READY WHEN YOU ARE</p>
              <h2 className="mb-0 mt-2 text-2xl font-medium tracking-[-0.04em] sm:text-3xl">
                Build a plan around your branches.
              </h2>
            </div>
            <Link
              href="/accounts/signup"
              className="inline-flex min-h-11 items-center gap-2 rounded-md bg-white px-4 text-[11px] font-semibold text-[#17192a] transition-colors hover:bg-[#eae8ff]"
            >
              Get started <ArrowRight size={15} />
            </Link>
          </div>
        </section>
      </main>

      <footer className="bg-[#151728] px-5 py-6 text-white sm:px-8">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-4">
          <Link href="/" aria-label="wipify home" className="text-sm font-semibold tracking-tight">wipify</Link>
          <p className="m-0 text-[10px] text-[#a8a9b5]">Connected tools for growing businesses.</p>
          <Link href="/about" className="text-[10px] text-[#d6d5e2] hover:text-white">
            About wipify
          </Link>
        </div>
      </footer>
    </div>
  )
}
