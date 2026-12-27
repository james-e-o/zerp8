'use client'

// Small shared pieces for the Accounting pages.
export const money = (n) =>
  Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const today = () => new Date().toISOString().slice(0, 10)
export const monthStart = () => today().slice(0, 8) + '01'
export const yearStart = () => today().slice(0, 5) + '01-01'

export function Card({ children, className = '' }) {
  return <div className={`rounded-xl border border-gray-100 bg-white ${className}`}>{children}</div>
}

export function Field({ label, children }) {
  return (
    <label className="flex flex-col gap-1 text-[11px] font-medium text-gray-500">
      {label}
      {children}
    </label>
  )
}

export const inputCls =
  'rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs text-slate-900 outline-none focus:border-core'

export const btnCls =
  'rounded-md bg-core px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-core/90 disabled:opacity-50'

export const btnGhostCls =
  'rounded-md border border-gray-200 px-4 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-gray-50 disabled:opacity-50'

export function Empty({ children }) {
  return <p className="px-4 py-8 text-center text-xs text-gray-400">{children}</p>
}

// Scroll area + padding for pages that sit under a layout with fixed header/tabs.
export function PageBody({ children, className = '' }) {
  return <div className={`min-h-0 flex-1 overflow-y-auto py-1 ${className}`}>{children}</div>
}
