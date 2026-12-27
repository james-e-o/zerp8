import { LedgerBalances } from '@/components/modules/accounting/ledger-balances'

export default function Page() {
  return <LedgerBalances kind="supplier" view="aged" />
}
