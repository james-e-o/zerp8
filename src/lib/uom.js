// Unit of measure label for a product variant.
//   1 pc(s)  -> "pc(s)"
//   500 ml   -> "500 ml"
// Accepts a catalog row (measurement_type, unit_symbol, base_quantity)
// or a useVariantNames entry (unitSymbol, baseQuantity).
export function uomLabel(source) {
  if (!source) return ''
  const symbol = source.unit_symbol ?? source.unitSymbol ?? ''
  if (!symbol) return ''
  const base = Number(source.base_quantity ?? source.baseQuantity ?? 1)
  if (!Number.isFinite(base) || base === 1) return symbol
  const text = Number.isInteger(base) ? String(base) : String(Number(base.toFixed(4)))
  return `${text} ${symbol}`
}
