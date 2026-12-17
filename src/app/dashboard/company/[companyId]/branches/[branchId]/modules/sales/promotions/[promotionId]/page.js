import PromotionFormPage from '@/components/modules/sales/promotion-form-page'

export default async function Page({ params }) {
  const { promotionId } = await params
  return <PromotionFormPage promotionId={promotionId} />
}
