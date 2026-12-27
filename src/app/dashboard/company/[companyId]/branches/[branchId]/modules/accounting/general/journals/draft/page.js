import { Empty, PageBody } from '@/components/modules/accounting/ui'

// Journals post the moment they are saved, so there are no drafts yet.
export default function Page() {
  return (
    <PageBody>
      <Empty>Journals are posted as soon as you save them, so there are no drafts. Draft journals can be added later if you need them.</Empty>
    </PageBody>
  )
}
