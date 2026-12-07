import { create } from 'zustand'
import sampleCover from './assets/sample-cover.jpg'

/**
 * The product builder's working copy, shared with the storefront preview so edits show there at once.
 * Kept in memory only: there is no backend for digital products yet, so nothing here is saved or published.
 */

export type BuilderKind = 'ebook' | 'course'
export type StoreTemplate = 'editorial' | 'bold'

export type Highlight = { title: string; detail: string }
export type CourseModule = { id: string; title: string; url: string }
export type Review = { id: string; initials: string; name: string; text: string; rating: number; status: 'pending' | 'approved' | 'hidden' }

export type ProductDraft = {
  title: string
  promise: string
  /** Formatted text (bold, italics, paragraphs, bullet lists), cleaned by safeHtml before it is shown. */
  about: string
  images: string[]
  fileName: string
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
}

export type AuthorProfile = { name: string; role: string; bio: string; image: string }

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

const shared = { currency: 'NGN', currencies: ['NGN', 'USD', 'GBP'], template: 'editorial' as StoreTemplate, accent: ACCENTS[0].hex, collectReviews: true }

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
  /** The creator's link handle: mycliq.link/{handle}/{slug}. */
  handle: string
  update: (kind: BuilderKind, patch: Partial<ProductDraft>) => void
  updateAuthor: (patch: Partial<AuthorProfile>) => void
}

export const useCreatorDrafts = create<DraftState>(set => ({
  drafts: initialDrafts(),
  author: {
    name: 'Amara Cole',
    role: 'Brand strategist · Teacher · Creator',
    bio: 'Amara is a brand strategist, educator, and founder of Amara Cole Studio. Over the last decade, she has helped more than 200 independent founders turn honest ideas into memorable brands—without losing the humanity that made their work special.',
    image: sampleCover,
  },
  handle: 'amara',
  update: (kind, patch) => set(state => ({ drafts: { ...state.drafts, [kind]: { ...state.drafts[kind], ...patch } } })),
  updateAuthor: patch => set(state => ({ author: { ...state.author, ...patch } })),
}))

export const slugify = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'untitled'

/** The creator's sellable link for a product (shown without https://). */
export const productLink = (handle: string, kind: BuilderKind, title: string) => `mycliq.link/${handle}/${slugify(title || (kind === 'ebook' ? 'new-ebook' : 'new-course'))}`

export const isBuilderKind = (value: unknown): value is BuilderKind => value === 'ebook' || value === 'course'
