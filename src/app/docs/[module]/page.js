import { notFound } from "next/navigation"
import { DocsModuleOverview } from "../components/docs-content"
import { docsAreas, docsGuides, docsModules, getDocsModule } from "@/lib/docs/registry"

export function generateStaticParams() {
  return [...docsModules, ...docsAreas, ...docsGuides].map(({ slug }) => ({ module: slug }))
}

export async function generateMetadata({ params }) {
  const { module: moduleSlug } = await params
  const module = getDocsModule(moduleSlug)

  return module
    ? { title: `${module.title} Docs | wipify`, description: module.summary }
    : { title: "Docs | wipify" }
}

export default async function DocsModulePage({ params }) {
  const { module: moduleSlug } = await params

  if (!getDocsModule(moduleSlug)) notFound()

  return <DocsModuleOverview moduleSlug={moduleSlug} />
}
