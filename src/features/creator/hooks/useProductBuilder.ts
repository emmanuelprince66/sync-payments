import { useState } from 'react'
import { useNavigate } from 'react-router'
import { creatorPreviewPath, paths } from '@/routes/paths'
import { comingSoon } from '../comingSoon'
import { productLink, useCreatorDrafts, type BuilderKind, type ProductDraft } from '../draftStore'

export const BUILDER_STEPS = [
  { id: 'content', label: 'Content' },
  { id: 'pricing', label: 'Pricing & link' },
  { id: 'design', label: 'Storefront' },
  { id: 'reviews', label: 'Testimonials' },
] as const

export type BuilderStep = (typeof BUILDER_STEPS)[number]['id']

/** The e-book / course builder: four steps over the shared draft (./draftStore), nothing saved to the backend yet. */
export function useProductBuilder(kind: BuilderKind) {
  const navigate = useNavigate()
  const draft = useCreatorDrafts(state => state.drafts[kind])
  const author = useCreatorDrafts(state => state.author)
  const handle = useCreatorDrafts(state => state.handle)
  const update = useCreatorDrafts(state => state.update)
  const updateAuthor = useCreatorDrafts(state => state.updateAuthor)
  const [step, setStep] = useState<BuilderStep>('content')
  const index = BUILDER_STEPS.findIndex(item => item.id === step)
  const openPreview = () => navigate(creatorPreviewPath(kind))

  const goTo = (next: BuilderStep) => {
    setStep(next)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return {
    kind,
    draft,
    author,
    link: productLink(handle, kind, draft.title),
    set: (patch: Partial<ProductDraft>) => update(kind, patch),
    setAuthor: updateAuthor,
    step,
    stepIndex: index,
    goTo,
    back: () => (index > 0 ? goTo(BUILDER_STEPS[index - 1].id) : undefined),
    next: () => (index < BUILDER_STEPS.length - 1 ? goTo(BUILDER_STEPS[index + 1].id) : openPreview()),
    isLast: index === BUILDER_STEPS.length - 1,
    openPreview,
    publish: () => comingSoon('Publishing products'),
    close: () => navigate(paths.creatorProducts),
  }
}

export type ProductBuilder = ReturnType<typeof useProductBuilder>
