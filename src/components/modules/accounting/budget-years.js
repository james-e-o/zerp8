// Accounting years to offer in budget screens, from the company year start month: last year, this year and next year.
export function budgetYears(startMonth = 1, now = new Date()) {
  const m = Number(startMonth) || 1
  const y = now.getMonth() + 1 >= m ? now.getFullYear() : now.getFullYear() - 1
  const label = (yy) => {
    const s = new Date(yy, m - 1, 1)
    const e = new Date(yy + 1, m - 1, 0)
    const f = (d) => d.toLocaleString('en', { month: 'short', year: 'numeric' })
    return `${f(s)} to ${f(e)}`
  }
  return [y - 1, y, y + 1].map((yy) => ({ value: `${yy}-${String(m).padStart(2, '0')}-01`, label: label(yy) }))
}

export function budgetMonths(yearStart) {
  const [y, m] = String(yearStart).split('-').map(Number)
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(y, m - 1 + i, 1)
    return { value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`, label: d.toLocaleString('en', { month: 'short' }) }
  })
}
