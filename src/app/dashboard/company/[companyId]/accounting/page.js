import PlannedPage from '@/components/modules/accounting/planned-page'

export default function Page() {
  return (
    <div className="p-3">
      <PlannedPage scope="company" section="overview" tab="overview" />
    </div>
  )
}
