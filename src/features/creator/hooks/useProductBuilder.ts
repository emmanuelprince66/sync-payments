import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { creatorApi, isCreatorLive, publishErrors, useCreatorProduct, useCreatorProfile, useInvalidateCreator, useProductTestimonials, useSaveCreatorProfile, useSetTestimonial, type ProductModule } from '@/api/creator'
import { useCurrentBusinessId } from '@/api/business'
import { paths } from '@/routes/paths'
import { comingSoon } from '../comingSoon'
import { ApiError } from '@/lib/api-client'
import { useBusinessDataStore } from '@/stores/business-data-store'
import { publishProblems, publishReason, requestProblems, saveProblems, type BuilderStep, type Problem } from '../builderProblems'
import { openPreviewTab, reservePreviewTab } from '../previewTab'
import { blankDraft, productLink, slugify, useCreatorDrafts, type BuilderKind, type ProductDraft, type Review } from '../draftStore'
import { fromProduct, fromProfile, fromTestimonials, mediaRole, profilePatch, toCreate, toPatch } from '../liveDraft'

export const BUILDER_STEPS = [
  { id: 'content', label: 'Content' },
  { id: 'pricing', label: 'Pricing & link' },
  { id: 'design', label: 'Storefront' },
  { id: 'reviews', label: 'Testimonials' },
] as const

export const BUILDER_TOP = 'builder-top'

/** A link name made from the creator's (or business's) name, for creators who haven't chosen one yet. */
const suggestHandle = (...names: string[]) => {
  const base = names.map(name => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '')).find(name => name.length >= 3)
  return (base ?? 'mystore').slice(0, 24)
}

/** Draft keys → backend fields, so a problem clears as soon as its field is edited. */
const PATCH_FIELDS: Record<string, string[]> = {
  title: ['title'], promise: ['short_promise'], about: ['description'], highlights: ['takeaways'], images: ['image'], fileName: ['deliverable_file'], previewName: ['free_preview_file'], modules: ['external_url'],
  price: ['primary_price'], compareAt: ['compare_at_price'], currency: ['primary_currency'], currencies: ['accepted_currencies'], bnpl: ['enable_bnpl'], affiliateCommission: ['affiliate_commission_pct'], template: ['template'], accent: ['brand_color'],
  name: ['display_name'], role: ['tagline'], bio: ['bio'], image: ['avatar'],
}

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
  /** What stopped the last save or publish, shown at the top of the step and beside each field until fixed. */
  const [problems, setProblems] = useState<Problem[]>([])
  const businessName = useBusinessDataStore(state => state.businessData?.name ?? '')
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
  // The page scrolls inside the app shell, not the window, so bring the step's top into view.
  const toTop = () => window.setTimeout(() => document.getElementById(BUILDER_TOP)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 0)
  const goTo = (next: BuilderStep) => { setStep(next); toTop() }
  /** Show what to fix, on the step where the first problem is. */
  const showProblems = (title: string, found: Problem[]) => {
    setProblems(found)
    if (found[0]?.step) setStep(found[0].step)
    toTop()
    toast.error(title, { description: found.length > 1 ? `${found.length} things to fix. See the list at the top.` : found[0]?.text })
  }
  const fixed = (...fields: string[]) => setProblems(list => (list.some(item => !item.field || fields.includes(item.field)) ? list.filter(item => item.field && !fields.includes(item.field)) : list))

  /** Save the creator profile. A first-time creator gets a link name from their name (with digits if it's taken). */
  const persistProfile = async () => {
    const state = useCreatorDrafts.getState()
    const suggested = !state.handle && !profile.data?.handle
    const author = state.author.name.trim() || profile.data?.displayName ? state.author : { ...state.author, name: businessName }
    const base = suggested ? suggestHandle(author.name, businessName) : state.handle
    for (let attempt = 0; ; attempt += 1) {
      const handle = attempt ? `${base}${Math.floor(10 + Math.random() * 990)}` : base
      const patch = profilePatch(author, handle, profile.data)
      if (!patch) return
      try {
        await saveProfile.mutateAsync(patch)
        return
      } catch (error) {
        const taken = requestProblems(kind, error).some(item => item.field === 'handle')
        if (!suggested || !taken || attempt >= 4) throw error
      }
    }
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
    const before = saveProblems(kind, current, useCreatorDrafts.getState().handle)
    if (before.length) { showProblems('Almost there', before); return null }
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
      await persistProfile()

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
      setProblems([])
      return id
    } catch (error) {
      showProblems('Couldn’t save your product', requestProblems(kind, error))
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
      const missing = publishProblems(kind, useCreatorDrafts.getState().drafts[kind])
      if (missing.length) { showProblems('Saved, but not ready to publish yet', missing); return }
      await creatorApi.publish(id)
      void invalidate()
      toast.success('Your product is live', { description: 'Share your link to start selling.' })
      navigate(paths.creatorProducts)
    } catch (error) {
      const reasons = publishErrors(error)
      showProblems('Saved, but not ready to publish yet', reasons.length ? reasons.map(publishReason) : requestProblems(kind, error))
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
    set: (patch: Partial<ProductDraft>) => { update(kind, patch); fixed(...Object.keys(patch).flatMap(key => PATCH_FIELDS[key] ?? [])) },
    setAuthor: (patch: Parameters<typeof updateAuthor>[0]) => { updateAuthor(patch); fixed(...Object.keys(patch).flatMap(key => PATCH_FIELDS[key] ?? [])) },
    problems,
    problemFor: (field: string) => problems.find(item => item.field === field)?.text,
    setHandle: (value: string) => { fixed('handle'); setHandle((value.trim() ? slugify(value) : '').replace(/-+/g, '').slice(0, 30)) },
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
