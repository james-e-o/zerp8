@AGENTS.md

## Currency display

- For branch-level amounts, use `currentBranch.base_currency` as the currency code.
- Resolve the display symbol from Supabase's `currencies` table (`code`, `symbol`) using that branch currency code. Keep the resolved row associated with its code so a stale symbol is not shown if the branch currency changes.
- Format monetary values with `formatCurrency` from `src/components/modules/procurement/dummy-data.js`, passing the amount, branch currency code, and resolved symbol: `formatCurrency(amount, branchCurrencyCode, currencySymbol)`.
- Do not manually prefix amounts with the currency code or use bare `toLocaleString()` for money. Use this same formatting for summary totals, balances, and activity amounts.
- If symbol lookup fails, log and surface the error; the formatter can fall back to `Intl.NumberFormat` using the currency code. For a branch's currency label, prefer the resolved symbol and fall back to the currency code.
