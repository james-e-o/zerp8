import { OrderStatusPill } from './quotation-shared'

export function OrderStatusBadge({ status }) {
  return <OrderStatusPill status={status} />
}

const TAGS = [
  { label: 'Delivery', keys: ['delivery_status', 'delivery_tag'] },
  { label: 'Invoicing', keys: ['invoicing_status', 'invoice_status', 'invoicing_tag', 'invoice_tag'] },
  { label: 'Payment', keys: ['payment_status', 'payment_tag'] },
]

function tagStyle(value) {
  const status = String(value).toLowerCase()
  if (/paid|complete|fulfilled|delivered|invoiced/.test(status)) return 'bg-emerald-50 text-emerald-700'
  if (/partial|partially|pending|due/.test(status)) return 'bg-amber-50 text-amber-700'
  if (/overdue|failed|cancelled|unpaid/.test(status)) return 'bg-red-50 text-red-700'
  return 'bg-slate-100 text-slate-700'
}

function formatTag(value) {
  return String(value)
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export function OrderTags({ tags }) {
  if (!tags) return null

  const values = TAGS.flatMap(({ label, keys }) => {
    const value = keys.map((key) => tags[key]).find((candidate) => typeof candidate === 'string' && candidate.trim())
    return value ? [{ label, value }] : []
  })

  if (!values.length) return null

  return values.map(({ label, value }) => (
    <span key={label} className={`inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[10px] font-medium ${tagStyle(value)}`}>
      {label}: {formatTag(value)}
    </span>
  ))
}
