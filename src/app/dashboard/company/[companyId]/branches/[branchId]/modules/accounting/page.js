'use client'

import { useState } from 'react'

import PageHeader from '@/components/PageHeader'
import EventSummary from '@/components/modules/accounting/event-summary'
import EventList from '@/components/modules/accounting/event-list'
import TabNav from '@/components/modules/sales/TabNav'
import ChartView from '@/components/modules/accounting/chart-view'

const TABS = [
  { value: 'summary', label: 'Summary' },
  { value: 'events', label: 'All events' },
  { value: 'chart', label: 'Chart of accounts' },
]

// Landing page of the Accounting module: what the ledger has received from Sales, Procurement and Inventory.
export default function AccountingLanding() {
  const [tab, setTab] = useState('summary')
  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader
        title="Overview"
        description="Accounting activity and ledger events for this branch."
      />
      <TabNav
        tabs={TABS}
        currentValue={tab}
        onValueChange={setTab}
        ariaLabel="Accounting activity views"
      />
      {tab === 'summary' ? <EventSummary onOpenEvents={() => setTab('events')} /> : tab === 'events' ? <EventList /> : <ChartView />}
    </div>
  )
}






