import { create } from 'zustand'
import { isCreatorLive } from '@/api/creator'
import { env } from '@/config/env'
import sampleCover from './assets/sample-cover.jpg'

/**
 * The product builder's working copy, shared with the storefront preview so edits show there at once.
 * With the creator API off (sample mode) it lives in memory only. Live, hooks/useProductBuilder loads a saved
 * product into it and saves it back; files picked here wait in `pending*` until that save uploads them.
 */

export type BuilderKind = 'ebook' | 'course'
export type StoreTemplate = 'editorial' | 'bold'

export type Highlight = { title: string; detail: string }
export type CourseModule = { id: string; title: string; url: string }
export type Review = { id: string; initials: string; name: string; text: string; rating: number; status: 'pending' | 'approved' | 'hidden' }

export type ProductDraft = {
  /** The saved product's id once it exists on the backend (live mode). */
  id: string
  slug: string
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  title: string
  promise: string
  /** Formatted text (bold, italics, paragraphs, bullet lists), cleaned by safeHtml before it is shown. */
  about: string
  images: string[]
  /** Backend media id for each image ('' until uploaded). */
  mediaIds: string[]
  /** Images picked but not uploaded yet, keyed by their preview URL. */
  pendingImages: Record<string, File>
  /** Saved images the creator replaced or removed: deleted on the next save. */
  removedMedia: string[]
  fileName: string
  pendingFile: File | null
  previewName: string
  pendingPreview: File | null
  highlights: Highlight[]
  modules: CourseModule[]
  currency: string
  price: number
  compareAt: number
  currencies: string[]
  template: StoreTemplate
  accent: string
  collectReviews: boolean
  reviews: Review[]
  bnpl: boolean
  affiliateEnabled: boolean
  affiliateCommission: number
}

export type AuthorProfile = { name: string; role: string; bio: string; image: string; pendingImage: File | null; payCharges: boolean }

export const CURRENCIES = ['NGN', 'USD', 'GBP', 'EUR', 'GHS'] as const

export const ACCENTS = [
  { id: 'orange', label: 'Orange', hex: '#FF7F00' },
  { id: 'blue', label: 'Blue', hex: '#1367D8' },
  { id: 'green', label: 'Green', hex: '#187A42' },
  { id: 'purple', label: 'Purple', hex: '#6D3FD1' },
  { id: 'charcoal', label: 'Charcoal', hex: '#1E1E1E' },
] as const

const sampleReviews = (): Review[] => [
  { id: 'r1', initials: 'MK', name: 'Maya K.', text: 'The clearest thing I’ve read about making your work stand out.', rating: 5, status: 'approved' },
  { id: 'r2', initials: 'DA', name: 'Dayo A.', text: 'Practical, beautiful, and surprisingly easy to apply.', rating: 5, status: 'pending' },
  { id: 'r3', initials: 'EO', name: 'Esi O.', text: 'Chapter three changed the way I explain my studio’s value.', rating: 4.8, status: 'pending' },
]

const shared = {
  id: '', slug: '', status: 'DRAFT' as const,
  currency: 'NGN', currencies: ['NGN', 'USD', 'GBP'], template: 'editorial' as StoreTemplate, accent: ACCENTS[0].hex, collectReviews: true,
  mediaIds: [] as string[], pendingImages: {} as Record<string, File>, removedMedia: [] as string[], pendingFile: null, previewName: '', pendingPreview: null,
  bnpl: false, affiliateEnabled: false, affiliateCommission: 20,
}

/** A blank product for the live builder: nothing pre-filled but the defaults. */
export const blankDraft = (): ProductDraft => ({ ...shared, currencies: ['NGN'], title: '', promise: '', about: '', images: [], fileName: '', highlights: [{ title: '', detail: '' }], modules: [], price: 0, compareAt: 0, reviews: [] })

const initialDrafts = (): Record<BuilderKind, ProductDraft> => ({
  ebook: {
    ...shared,
    title: 'The Quiet Advantage',
    promise: 'Build a brand people remember—without shouting.',
    about: '<p>A practical, beautifully illustrated guide to finding your edge, shaping your story, and becoming the obvious choice for the people you want to serve.</p><p><strong>You do not need to be louder.</strong> You need a point of view people can recognize, trust, and remember.</p>',
    images: [sampleCover, sampleCover, sampleCover],
    fileName: 'quiet-advantage.pdf',
    highlights: [
      { title: 'Find your quiet advantage', detail: 'Name the thing only you can bring to the work.' },
      { title: 'Tell a story that sticks', detail: 'Turn your point of view into a message people feel.' },
      { title: 'Create visible momentum', detail: 'Build a simple rhythm for showing up consistently.' },
    ],
    modules: [],
    price: 12_900,
    compareAt: 17_900,
    reviews: sampleReviews(),
  },
  course: {
    ...shared,
    title: 'Brand Clarity in 7 Days',
    promise: 'Find your message and turn it into momentum.',
    about: '<p>A focused, practical course to help creators find their voice and shape a clear brand.</p>',
    images: [sampleCover],
    fileName: '',
    highlights: [],
    modules: [
      { id: 'm1', title: 'Welcome & your brand baseline', url: 'https://drive.google.com/lesson-01' },
      { id: 'm2', title: 'Find your quiet advantage', url: 'https://vimeo.com/lesson-02' },
      { id: 'm3', title: 'Shape a message that sticks', url: '' },
    ],
    price: 45_000,
    compareAt: 60_000,
    reviews: sampleReviews(),
  },
})

type DraftState = {
  drafts: Record<BuilderKind, ProductDraft>
  /** Saved once and shown on every product page. */
  author: AuthorProfile
  /** The creator's link handle: creators.mycliq.ng/{handle}/{slug}. */
  handle: string
  update: (kind: BuilderKind, patch: Partial<ProductDraft>) => void
  /** Which saved product each builder holds (live): a product id, or `new-ebook` / `new-course` before the first save. */
  loaded: Record<BuilderKind, string | null>
  replace: (kind: BuilderKind, draft: ProductDraft, loadedKey: string) => void
  markLoaded: (kind: BuilderKind, loadedKey: string) => void
  updateAuthor: (patch: Partial<AuthorProfile>) => void
  setHandle: (handle: string) => void
}

export const useCreatorDrafts = create<DraftState>(set => ({
  // Live, both builders start empty: the sample book must never show in a real creator's builder or preview.
  drafts: isCreatorLive() ? { ebook: blankDraft(), course: blankDraft() } : initialDrafts(),
  // Live, the author and handle start empty and the creator's saved profile fills them: sample values must
  // never be saved to a real profile (a first save used to store "amara" and the sample tagline).
  author: isCreatorLive() ? { name: '', role: '', bio: '', image: '', pendingImage: null, payCharges: false } : {
    name: 'Amara Cole',
    role: 'Brand strategist · Teacher · Creator',
    bio: 'Amara is a brand strategist, educator, and founder of Amara Cole Studio. Over the last decade, she has helped more than 200 independent founders turn honest ideas into memorable brands—without losing the humanity that made their work special.',
    image: sampleCover,
    pendingImage: null,
    payCharges: false,
  },
  handle: isCreatorLive() ? '' : 'amara',
  update: (kind, patch) => set(state => ({ drafts: { ...state.drafts, [kind]: { ...state.drafts[kind], ...patch } } })),
  loaded: { ebook: null, course: null },
  replace: (kind, draft, loadedKey) => set(state => ({ drafts: { ...state.drafts, [kind]: draft }, loaded: { ...state.loaded, [kind]: loadedKey } })),
  markLoaded: (kind, loadedKey) => set(state => ({ loaded: { ...state.loaded, [kind]: loadedKey } })),
  updateAuthor: patch => set(state => ({ author: { ...state.author, ...patch } })),
  setHandle: handle => set({ handle }),
}))

export const slugify = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'untitled'

/** The creator site's address without https:// (creators.mycliq.ng; localhost:3001 when testing locally). */
export const creatorSiteHost = env.creatorSiteUrl.replace(/^https?:\/\//, '')

/** The creator's sellable link for a product (shown without https://). */
export const productLink = (handle: string, kind: BuilderKind, title: string, slug = '') => `${creatorSiteHost}/${handle || 'your-name'}/${slug || slugify(title || (kind === 'ebook' ? 'new-ebook' : 'new-course'))}`

export const isBuilderKind = (value: unknown): value is BuilderKind => value === 'ebook' || value === 'course'
