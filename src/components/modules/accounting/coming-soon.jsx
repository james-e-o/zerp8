import { Empty, PageBody } from './ui'

export default function ComingSoon({ children }) {
  return (
    <PageBody>
      <Empty>{children}</Empty>
    </PageBody>
  )
}
