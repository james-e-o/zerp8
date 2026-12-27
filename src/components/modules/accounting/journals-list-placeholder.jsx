'use client'

import { useState } from 'react'
import { Input } from '@/components/ui/input'

const EMPTY_TEXT = {
  all: 'No journal entries yet.',
  draft: 'No draft journals.',
  posted: 'No posted journals.',
  reversed: 'No reversed journals.',
}

export default function AccountingJournalsList({ view = 'all' }) {
  const [search, setSearch] = useState('')

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto py-3 text-xs">
      <Input
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search by journal number or memo..."
        className="h-8 max-w-xs text-xs"
      />
      <div className="flex min-h-40 items-center justify-center rounded-sm border border-dashed border-border px-6 text-center text-sm text-muted-foreground">
        {search ? 'No journal entries match your search.' : EMPTY_TEXT[view] || EMPTY_TEXT.all}
      </div>
    </div>
  )
}
