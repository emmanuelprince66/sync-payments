import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { creatorApi, isCreatorLive, publishErrors, useCreatorProduct, useCreatorProfile, useInvalidateCreator, useProductTestimonials, useSaveCreatorProfile, useSetTestimonial, type ProductModule } from '@/api/creator'
import { useCurrentBusinessId } from '@/api/business'
import { paths } from '@/routes/paths'
import { comingSoon } from '../comingSoon'
import { ApiError } from '@/lib/api-client'
import { openPreviewTab, reservePreviewTab } from '../previewTab'
import { blankDraft, productLink, slugify, useCreatorDrafts, type BuilderKind, type ProductDraft, type Review } from '../draftStore'
import { fromProduct, fromProfile, fromTestimonials, mediaRole, profilePatch, toCreate, toPatch } from '../liveDraft'

export const BUILDER_STEPS = [
  { id: 'content', label: 'Content' },
  { id: 'pricing', label: 'Pricing & link' },
  { id: 'design', label: 'Storefront' },
  { id: 'reviews', label: 'Testimonials' },
] as const

export type BuilderStep = (typeof BUILDER_STEPS)[number]['id']

const HTTPS = /^https:\/\/\S+$/i

const message = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong. Please try again.')

/**
 * The e-book / course builder: four steps over the shared draft (../draftStore).
 * Sample mode keeps everything in memory. Live (VITE_CREATOR_API=on), `?id=` names the saved product:
 * the first save creates it, each "Save and continue" saves every step, and Publish runs the backend's checks.
 */
export function useProductBuilder(kind: BuilderKind) {
  const live = isCreatorLive()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const productId = params.get('id')
  const { businessId } = useCurrentBusinessId()

  const draft = useCreatorDrafts(state => state.drafts[kind])
  const author = useCreatorDrafts(state => state.author)
  const handle = useCreatorDrafts(state => state.handle)
  const update = useCreatorDrafts(state => state.update)
  const replace = useCreatorDrafts(state => state.replace)
  const updateAuthor = useCreatorDrafts(state => state.updateAuthor)
  const setHandle = useCreatorDrafts(state => state.setHandle)
  const loadedFor = useCreatorDrafts(state => state.loaded[kind])
  const markLoaded = useCreatorDrafts(state => state.markLoaded)

  const product = useCreatorProduct(productId)
  const testimonials = useProductTestimonials(productId)
  const profile = useCreatorProfile()
  const saveProfile = useSaveCreatorProfile()
  const setTestimonial = useSetTestimonial(productId)
  const invalidate = useInvalidateCreator()

  const [step, setStep] = useState<BuilderStep>('content')
  const [saving, setSaving] = useState(false)
  const [publishing, setPublishing] = useState(false)
  /** The modules as last saved, to tell which ones to add, change or delete. */
  const savedModules = useRef<ProductModule[]>([])
  /** The product the first save just created, until the address catches up with `?id=` (so the draft isn't reset). */
  const [createdId, setCreatedId] = useState<string | null>(null)

  const key = productId ?? createdId ?? `new-${kind}`
  const ready = !live || loadedFor === key

  // Live: load the saved product (or start blank) once per product, so later refetches never overwrite edits.
  useEffect(() => {
    if (!live || loadedFor === key) return
    if (!productId) replace(kind, blankDraft(), key)
    else if (product.data && !testimonials.isLoading) replace(kind, fromProduct(product.data, testimonials.data ?? []), key)
  }, [live, key, loadedFor, kind, productId, product.data, testimonials.isLoading, testimonials.data, replace])

  // Buyers' testimonials, whenever they load or change (approving one refetches them).
  useEffect(() => {
    if (live && productId && loadedFor === productId && testimonials.data) update(kind, { reviews: fromTestimonials(testimonials.data) })
  }, [live, kind, productId, loadedFor, testimonials.data, update])

  // The lessons as saved, whenever a saved product is (re)loaded.
  useEffect(() => {
    if (live && product.data && loadedFor === product.data.id) savedModules.current = product.data.modules
  }, [live, product.data, loadedFor])

  // Live: the creator's profile fills the author section and the link handle.
  useEffect(() => {
    if (!live || !profile.data) return
    updateAuthor(fromProfile(profile.data))
    setHandle(profile.data.handle)
  }, [live, profile.data, updateAuthor, setHandle])

  const index = BUILDER_STEPS.findIndex(item => item.id === step)
  const openPreview = () => openPreviewTab(kind)
  const goTo = (next: BuilderStep) => {
    setStep(next)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const syncImages = async (id: string, current: ProductDraft) => {
    const images = [...current.images]
    const mediaIds = [...current.mediaIds]
    for (let at = 0; at < images.length; at += 1) {
      const file = current.pendingImages[images[at]]
      if (!file || mediaIds[at]) continue
      const media = await creatorApi.addMedia(id, file, mediaRole(kind, at), at)
      URL.revokeObjectURL(images[at])
      images[at] = media.url || images[at]
      mediaIds[at] = media.id
    }
    for (const mediaId of current.removedMedia) await creatorApi.removeMedia(id, mediaId).catch(() => undefined)
    update(kind, { images, mediaIds, pendingImages: {}, removedMedia: [] })
  }

  const syncModules = async (id: string, modules: ProductDraft['modules']) => {
    const before = new Map(savedModules.current.map(item => [item.id, item]))
    const after: ProductModule[] = []
    for (const [position, module] of modules.entries()) {
      const saved = before.get(module.id)
      const fields = { title: module.title.trim(), external_url: module.url.trim(), position }
      if (!saved) after.push(await creatorApi.addModule(id, fields))
      else {
        before.delete(module.id)
        after.push(saved.title !== fields.title || saved.url !== fields.external_url || saved.position !== position
          ? await creatorApi.updateModule(id, module.id, fields)
          : saved)
      }
    }
    for (const removed of before.keys()) await creatorApi.removeModule(id, removed)
    savedModules.current = after
    update(kind, { modules: after.map(item => ({ id: item.id, title: item.title, url: item.url })) })
  }

  /** Live save of every step. Returns the product id, or null when something stopped it (already explained in a toast). */
  const save = async (): Promise<string | null> => {
    const current = useCreatorDrafts.getState().drafts[kind]
    if (!current.title.trim()) { toast.error(`Add ${kind === 'ebook' ? 'a book title' : 'a course name'} first`); goTo('content'); return null }
    const badLesson = current.modules.find(module => !module.title.trim() || !HTTPS.test(module.url.trim()))
    if (badLesson) { toast.error('Each lesson needs a title and a link starting with https://'); goTo('content'); return null }
    if (!businessId) { toast.error('Choose a business first'); return null }

    // Only touch the profile once it has loaded (or doesn't exist yet): saving against a profile that failed to
    // load would overwrite the real one with blanks.
    const noProfileYet = profile.error instanceof ApiError && profile.error.status === 404
    if (!profile.data && !noProfileYet) {
      toast.error(profile.isError ? 'Couldn’t load your creator profile' : 'Still loading your creator profile', { description: profile.isError ? 'Refresh the page and try again.' : 'Try again in a moment.' })
      return null
    }

    setSaving(true)
    try {
      const state = useCreatorDrafts.getState()
      const patch = profilePatch(state.author, state.handle, profile.data)
      if (patch) await saveProfile.mutateAsync(patch)

      let id = current.id || productId || ''
      if (!id) {
        const created = await creatorApi.create(businessId, toCreate(kind, current))
        id = created.id
        update(kind, { id, slug: created.slug })
        setCreatedId(id)
        markLoaded(kind, id)
        setParams({ id }, { replace: true })
      }
      const saved = await creatorApi.update(id, toPatch(kind, current))
      update(kind, { slug: saved.slug, status: saved.status, pendingFile: null, pendingPreview: null })
      await syncImages(id, useCreatorDrafts.getState().drafts[kind])
      await syncModules(id, useCreatorDrafts.getState().drafts[kind].modules)
      void invalidate()
      return id
    } catch (error) {
      toast.error('Couldn’t save your product', { description: message(error) })
      return null
    } finally {
      setSaving(false)
    }
  }

  const next = async () => {
    const last = index >= BUILDER_STEPS.length - 1
    const tab = live && last ? reservePreviewTab(kind) : null
    if (live && !(await save())) { tab?.cancel(); return }
    if (!last) goTo(BUILDER_STEPS[index + 1].id)
    else if (tab) tab.show()
    else openPreview()
  }

  const publish = async () => {
    if (!live) { comingSoon('Publishing products'); return }
    setPublishing(true)
    try {
      const id = await save()
      if (!id) return
      await creatorApi.publish(id)
      void invalidate()
      toast.success('Your product is live', { description: 'Share your link to start selling.' })
      navigate(paths.creatorProducts)
    } catch (error) {
      const reasons = publishErrors(error)
      toast.error('Not ready to publish yet', { description: reasons.length ? reasons.join(' · ') : message(error), duration: 8000 })
    } finally {
      setPublishing(false)
    }
  }

  const setReviewStatus = (id: string, status: Review['status']) => {
    update(kind, { reviews: draft.reviews.map(review => (review.id === id ? { ...review, status } : review)) })
    if (live && status !== 'pending') setTestimonial.mutate({ id, status: status === 'approved' ? 'APPROVED' : 'HIDDEN' }, { onError: error => toast.error('Couldn’t update that testimonial', { description: message(error) }) })
  }

  return {
    kind,
    live,
    loading: !ready,
    loadError: live && product.isError ? message(product.error) : '',
    saving,
    publishing,
    draft,
    author,
    handle,
    link: productLink(handle, kind, draft.title, draft.slug),
    set: (patch: Partial<ProductDraft>) => update(kind, patch),
    setAuthor: updateAuthor,
    setHandle: (value: string) => setHandle(slugify(value).replace(/-+/g, '').slice(0, 30)),
    setReviewStatus,
    step,
    stepIndex: index,
    goTo,
    back: () => (index > 0 ? goTo(BUILDER_STEPS[index - 1].id) : undefined),
    next,
    isLast: index === BUILDER_STEPS.length - 1,
    openPreview,
    publish,
    close: () => navigate(paths.creatorProducts),
  }
}

export type ProductBuilder = ReturnType<typeof useProductBuilder>
