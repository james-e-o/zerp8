'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import PageHeader from '@/components/PageHeader'
import { getSection } from './sections'

// Header, tabs and (when the active tab has one) the action button for one Accounting section.
export default function SectionShell({ scope, section, basePath, children }) {
  const pathname = usePathname() || ''
  const config = getSection(scope, section)
  if (!config) return children

  const active =
    config.tabs.find((tab) => pathname === `${basePath}/${tab.value}` || pathname.startsWith(`${basePath}/${tab.value}/`)) ||
    config.tabs[0]

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader
        title={config.title}
        description={config.description}
        action={
          active?.action && pathname === `${basePath}/${active.value}` ? (
            <Link
              href={`${basePath}/${active.value}/${active.action.href}`}
              className="rounded-md bg-core px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-core/90"
            >
              {active.action.label}
            </Link>
          ) : null
        }
      />
      <nav className="flex gap-1 overflow-x-auto border-b border-gray-100 px-1" aria-label={`${config.title} tabs`}>
        {config.tabs.map((tab) => {
          const isActive = tab.value === active?.value
          return (
            <Link
              key={tab.value}
              href={`${basePath}/${tab.value}`}
              className={`whitespace-nowrap border-b-2 px-3 py-2 text-xs font-medium transition-colors ${
                isActive
                  ? 'border-core text-core'
                  : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
            >
              {tab.label}
            </Link>
          )
        })}
      </nav>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">{children}</div>
    </div>
  )
}
