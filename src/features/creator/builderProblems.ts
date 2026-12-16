import { ApiError } from '@/lib/api-client'
import { fieldErrors, fieldSentence } from '@/lib/api-error'
import type { BuilderKind, ProductDraft } from './draftStore'

export type BuilderStep = 'content' | 'pricing' | 'design' | 'reviews'

/** Something stopping a save or publish: what to fix, and the step it is on (none when it isn't about a field). */
export type Problem = { field: string; text: string; step?: BuilderStep }

const HTTPS = /^https:\/\/\S+$/i

/** The backend's field names as the builder labels them, and where each one lives. */
const FIELDS: Record<string, { label: string | ((kind: BuilderKind) => string); step: BuilderStep }> = {
  title: { label: kind => (kind === 'ebook' ? 'Book title' : 'Course name'), step: 'content' },
  short_promise: { label: 'Short promise', step: 'content' },
  description: { label: kind => (kind === 'ebook' ? 'About the book' : 'Description'), step: 'content' },
  takeaways: { label: 'What readers will take away', step: 'content' },
  deliverable_file: { label: 'Book PDF', step: 'content' },
  free_preview_file: { label: 'Free first chapter', step: 'content' },
  image: { label: 'Product image', step: 'content' },
  external_url: { label: 'Lesson link', step: 'content' },
  display_name: { label: 'Author name', step: 'content' },
  tagline: { label: 'What you do', step: 'content' },
  bio: { label: 'Author story', step: 'content' },
  avatar: { label: 'Author photo', step: 'content' },
  handle: { label: 'Link name', step: 'pricing' },
  primary_price: { label: 'Price', step: 'pricing' },
  compare_at_price: { label: 'Compare-at price', step: 'pricing' },
  primary_currency: { label: 'Currency', step: 'pricing' },
  accepted_currencies: { label: 'Accepted currencies', step: 'pricing' },
  enable_bnpl: { label: 'Pay later', step: 'pricing' },
  affiliate_commission_pct: { label: 'Affiliate commission', step: 'pricing' },
  template: { label: 'Template', step: 'design' },
  brand_color: { label: 'Brand color', step: 'design' },
}

/** What must be right before a save is worth sending. */
export const saveProblems = (kind: BuilderKind, draft: ProductDraft, handle: string): Problem[] => {
  const problems: Problem[] = []
  if (!draft.title.trim()) problems.push({ field: 'title', step: 'content', text: `Add ${kind === 'ebook' ? 'a book title' : 'a course name'}` })
  draft.modules.forEach((module, index) => {
    if (!module.title.trim()) problems.push({ field: 'external_url', step: 'content', text: `Lesson ${index + 1} needs a title` })
    if (!HTTPS.test(module.url.trim())) problems.push({ field: 'external_url', step: 'content', text: `Lesson ${index + 1} needs a link starting with https://` })
  })
  if (handle && handle.length < 3) problems.push({ field: 'handle', step: 'pricing', text: 'Your link name needs at least 3 letters or numbers' })
  return problems
}

/** What is still missing before the product can go live (the backend's publish checks, said up front). */
export const publishProblems = (kind: BuilderKind, draft: ProductDraft): Problem[] => {
  const problems: Problem[] = []
  if (kind === 'ebook') {
    const missing = 2 - draft.images.length
    if (missing > 0) problems.push({ field: 'image', step: 'content', text: missing === 2 ? 'Add at least 2 images of your book' : 'Add 1 more image of your book (2 needed)' })
    if (!draft.fileName) problems.push({ field: 'deliverable_file', step: 'content', text: 'Upload the PDF buyers will receive' })
  } else if (!draft.modules.length) problems.push({ field: 'external_url', step: 'content', text: 'Add at least 1 lesson' })
  if (!(draft.price > 0)) problems.push({ field: 'primary_price', step: 'pricing', text: 'Set a price' })
  return problems
}

/** A failed request as things to fix: one per rejected field, or the one message when no field is to blame. */
export const requestProblems = (kind: BuilderKind, error: unknown): Problem[] => {
  const fields = error instanceof ApiError && error.status === 400 ? fieldErrors(error.data) : []
  const known = fields.map(({ field, text }): Problem => {
    const info = FIELDS[field]
    const label = info ? (typeof info.label === 'string' ? info.label : info.label(kind)) : field.replace(/_/g, ' ').replace(/^./, letter => letter.toUpperCase())
    return { field, step: info?.step, text: fieldSentence(label, text) }
  })
  if (known.length) return known
  return [{ field: '', text: error instanceof Error ? error.message : 'Something went wrong. Please try again.' }]
}

/** Publish reasons arrive as sentences ("EBOOK requires >= 2 gallery images"): put them in plain words. */
export const publishReason = (reason: string): Problem => {
  if (/image|media|gallery/i.test(reason)) return { field: 'image', step: 'content', text: 'Add at least 2 images of your product' }
  if (/deliverable|pdf/i.test(reason)) return { field: 'deliverable_file', step: 'content', text: 'Upload the PDF buyers will receive' }
  if (/module|lesson/i.test(reason)) return { field: 'external_url', step: 'content', text: 'Add at least 1 lesson' }
  if (/price/i.test(reason)) return { field: 'primary_price', step: 'pricing', text: reason.replace(/primary_price/gi, 'Price') }
  const field = Object.keys(FIELDS).find(key => reason.toLowerCase().includes(key) || reason.toLowerCase().includes(key.replace(/_/g, ' ')))
  return { field: field ?? '', step: field ? FIELDS[field].step : undefined, text: reason }
}
