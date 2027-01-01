'use client'

import { inputCls } from '@/components/modules/accounting/ui'

// Editable debit/credit lines. value: [{ account_code, debit, credit, memo }]
export const emptyLines = () => [{ account_code: '', debit: '', credit: '', memo: '' }, { account_code: '', debit: '', credit: '', memo: '' }]

export function cleanLines(lines) {
  return lines
    .filter((l) => l.account_code || l.debit || l.credit)
    .map((l) => ({ account_code: String(l.account_code).trim(), debit: Number(l.debit) || 0, credit: Number(l.credit) || 0, memo: l.memo || null }))
}

export default function JournalLinesEditor({ value, onChange }) {
  const set = (i, k, v) => onChange(value.map((l, j) => (j === i ? { ...l, [k]: v } : l)))
  const dr = value.reduce((s, l) => s + (Number(l.debit) || 0), 0)
  const cr = value.reduce((s, l) => s + (Number(l.credit) || 0), 0)
  return (
    <div className="space-y-1.5">
      {value.map((l, i) => (
        <div key={i} className="flex flex-wrap gap-1.5">
          <input className={`${inputCls} w-24`} placeholder="Account code" value={l.account_code} onChange={(e) => set(i, 'account_code', e.target.value)} />
          <input className={`${inputCls} w-28`} type="number" min="0" step="0.01" placeholder="Debit" value={l.debit} onChange={(e) => set(i, 'debit', e.target.value)} />
          <input className={`${inputCls} w-28`} type="number" min="0" step="0.01" placeholder="Credit" value={l.credit} onChange={(e) => set(i, 'credit', e.target.value)} />
          <input className={`${inputCls} min-w-40 flex-1`} placeholder="Memo" value={l.memo} onChange={(e) => set(i, 'memo', e.target.value)} />
        </div>
      ))}
      <div className="flex items-center justify-between text-[11px] text-gray-500">
        <button type="button" className="text-core hover:underline" onClick={() => onChange([...value, { account_code: '', debit: '', credit: '', memo: '' }])}>Add a line</button>
        <span className={dr === cr ? 'text-emerald-600' : 'text-red-500'}>Debits {dr.toFixed(2)} · Credits {cr.toFixed(2)}</span>
      </div>
    </div>
  )
}