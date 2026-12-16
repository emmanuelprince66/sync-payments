import type { CreatorProduct, CreatorProfile, MediaRole, Testimonial } from '@/api/creator'
import { initials } from '@/lib/format'
import { ACCENTS, blankDraft, type AuthorProfile, type BuilderKind, type Highlight, type ProductDraft, type Review } from './draftStore'

/** Converts between the builder's draft (./draftStore) and the creator API's product and profile. */

const SEPARATOR = ' — '

/** A takeaway is one line on the backend: "Title — detail". */
export const toTakeaways = (highlights: Highlight[]) =>
  highlights.filter(item => item.title.trim()).map(item => (item.detail.trim() ? `${item.title.trim()}${SEPARATOR}${item.detail.trim()}` : item.title.trim()))

const fromTakeaways = (takeaways: string[]): Highlight[] =>
  takeaways.map(line => { const [title, ...rest] = line.split(SEPARATOR); return { title: title.trim(), detail: rest.join(SEPARATOR).trim() } })

export const fromTestimonials = (rows: Testimonial[]): Review[] =>
  rows.map(row => ({ id: row.id, initials: initials(row.name) || 'VB', name: row.name, text: row.comment, rating: row.rating, status: row.status === 'APPROVED' ? 'approved' : row.status === 'HIDDEN' ? 'hidden' : 'pending' }))

export const fromProduct = (product: CreatorProduct, testimonials: Testimonial[] = []): ProductDraft => ({
  ...blankDraft(),
  id: product.id,
  slug: product.slug,
  status: product.status,
  title: product.title,
  promise: product.promise,
  about: product.description,
  images: product.media.map(item => item.url),
  mediaIds: product.media.map(item => item.id),
  fileName: product.deliverable ? decodeURIComponent(product.deliverable.split('?')[0].split('/').pop() || 'Uploaded file') : '',
  previewName: product.freePreview ? decodeURIComponent(product.freePreview.split('?')[0].split('/').pop() || 'Free preview') : '',
  highlights: product.takeaways.length ? fromTakeaways(product.takeaways) : [{ title: '', detail: '' }],
  modules: product.modules.map(item => ({ id: item.id, title: item.title, url: item.url })),
  currency: product.currency,
  price: product.price,
  compareAt: product.compareAt,
  currencies: product.currencies.length ? product.currencies : [product.currency],
  template: product.template === 'BOLD_LAUNCH' ? 'bold' : 'editorial',
  accent: product.brandColor || ACCENTS[0].hex,
  collectReviews: product.collectTestimonials,
  reviews: fromTestimonials(testimonials),
  bnpl: product.bnpl,
  affiliateEnabled: product.affiliateEnabled,
  affiliateCommission: product.affiliateCommission || 20,
})

/** Every builder field the PATCH endpoint takes. Files go only when a new one was picked. */
export const toPatch = (kind: BuilderKind, draft: ProductDraft): Record<string, unknown> => ({
  product_type: kind === 'course' ? 'COURSE' : 'EBOOK',
  title: draft.title.trim(),
  short_promise: draft.promise.trim(),
  description: draft.about,
  takeaways: kind === 'ebook' ? toTakeaways(draft.highlights) : [],
  primary_currency: draft.currency,
  primary_price: draft.price,
  compare_at_price: draft.compareAt > draft.price ? draft.compareAt : null,
  accepted_currencies: draft.currencies.includes(draft.currency) ? draft.currencies : [draft.currency, ...draft.currencies],
  enable_bnpl: draft.bnpl,
  template: draft.template === 'bold' ? 'BOLD_LAUNCH' : 'EDITORIAL_STORY',
  brand_color: draft.accent,
  collect_testimonials: draft.collectReviews,
  affiliate_enabled: draft.affiliateEnabled,
  affiliate_commission_pct: draft.affiliateCommission,
  ...(draft.pendingFile ? { deliverable_file: draft.pendingFile } : {}),
  ...(draft.pendingPreview ? { free_preview_file: draft.pendingPreview } : {}),
})

/** The content fields a new product is created with (the rest follow in a PATCH). */
export const toCreate = (kind: BuilderKind, draft: ProductDraft) => ({
  product_type: kind === 'course' ? 'COURSE' : 'EBOOK',
  title: draft.title.trim(),
  short_promise: draft.promise.trim(),
  description: draft.about,
  takeaways: kind === 'ebook' ? toTakeaways(draft.highlights) : [],
})

const EBOOK_ROLES: MediaRole[] = ['PRIMARY_COVER', 'BOOK_MOCKUP', 'INTERIOR_DETAIL']
export const mediaRole = (kind: BuilderKind, index: number): MediaRole =>
  kind === 'course' ? 'COURSE_THUMBNAIL' : EBOOK_ROLES[Math.min(index, EBOOK_ROLES.length - 1)]

export const fromProfile = (profile: CreatorProfile): Partial<AuthorProfile> => ({
  name: profile.displayName,
  role: profile.tagline,
  bio: profile.bio,
  image: profile.avatar,
  pendingImage: null,
  payCharges: profile.payTransactionCharges,
})

/** The profile fields that changed since it was loaded (null when nothing did). A new profile skips what is still empty. */
export const profilePatch = (author: AuthorProfile, handle: string, saved: CreatorProfile | undefined): Record<string, unknown> | null => {
  const patch: Record<string, unknown> = {}
  const text = (key: string, value: string, before: string | undefined) => { if (value.trim() !== (before ?? '')) patch[key] = value.trim() }
  text('display_name', author.name, saved?.displayName)
  text('tagline', author.role, saved?.tagline)
  text('bio', author.bio, saved?.bio)
  if (!saved || author.payCharges !== saved.payTransactionCharges) patch.pay_transaction_charges = author.payCharges
  if (handle && handle !== saved?.handle) patch.handle = handle
  if (author.pendingImage) patch.avatar = author.pendingImage
  return Object.keys(patch).length ? patch : null
}
