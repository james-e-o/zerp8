'use client'

// Shared by the promotions list, the promotion form and the invoice / pro forma forms.
export const today = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

// off | scheduled | running | ended (dates are plain yyyy-mm-dd strings, so they compare as text)
export function promotionState(promotion, on = today()) {
  if (!promotion.is_active) return 'off'
  if (promotion.starts_on > on) return 'scheduled'
  if (promotion.ends_on && promotion.ends_on < on) return 'ended'
  return 'running'
}

const STYLES = {
  running: ['Running', 'bg-emerald-50 text-emerald-700'],
  scheduled: ['Scheduled', 'bg-blue-50 text-blue-700'],
  ended: ['Ended', 'bg-slate-100 text-slate-700'],
  off: ['Off', 'bg-amber-50 text-amber-700'],
}

export function PromotionStatusPill({ promotion }) {
  const [label, tone] = STYLES[promotionState(promotion)]
  return <span className={`inline-flex items-center rounded-sm px-1.5 py-0.5 text-[10px] font-medium ${tone}`}>{label}</span>
}

export const describeDiscount = (promotion, money) =>
  promotion.kind === 'percentage' ? `${Number(promotion.value)}% off` : `${money(promotion.value)} off`
