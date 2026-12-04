/**
 * Sample data for the Create & sell screens (Creator home, Products & courses, Affiliate hub). There is no
 * backend for digital products yet: these stand in until the endpoints exist, and every action that would
 * need one says "coming soon".
 */

export type ProductKind = 'ebook' | 'course' | 'playbook'
export type ProductStatus = 'Published' | 'Draft'

export type CreatorProduct = {
  id: string
  kind: ProductKind
  title: string
  summary: string
  status: ProductStatus
  price: number
  sales: number
  revenue: number
  /** Courses: how many lessons, and how far through building it the creator is. */
  lessons?: number
  progress?: number
}

export const PRODUCTS: CreatorProduct[] = [
  { id: 'p1', kind: 'ebook', title: 'The Quiet Advantage', summary: 'A practical guide to building a brand people remember.', status: 'Published', price: 12_900, sales: 142, revenue: 1_631_800 },
  { id: 'p2', kind: 'course', title: 'Brand Clarity in 7 Days', summary: 'Six practical lessons to find your voice and message.', status: 'Draft', price: 45_000, sales: 0, revenue: 0, lessons: 6, progress: 60 },
]

export const CREATOR_STATS = {
  revenue: 1_864_000,
  revenueChange: '+24.8% this month',
  sales: 164,
  products: 3,
  audience: 1_248,
  audienceChange: '+86 new people',
  conversion: 8.4,
  visits: 2_106,
}

/** Subscribers and buyers over the last 30 days, in 12 steps. */
export const AUDIENCE_GROWTH = [18, 26, 22, 34, 31, 43, 51, 47, 58, 65, 69, 84]

export const INSIGHT = { interested: 36 }

export type AffiliateProduct = { id: string; kind: ProductKind; title: string; creator: string; price: number; sales: number; commission: number }

export const AFFILIATE_PRODUCTS: AffiliateProduct[] = [
  { id: 'a1', kind: 'ebook', title: 'The Quiet Advantage', creator: 'Amara Cole', price: 12_900, sales: 142, commission: 25 },
  { id: 'a2', kind: 'course', title: 'Brand Clarity in 7 Days', creator: 'Amara Cole', price: 45_000, sales: 48, commission: 20 },
  { id: 'a3', kind: 'playbook', title: 'The Creative Pricing Playbook', creator: 'Nana Agyemang', price: 8_900, sales: 306, commission: 30 },
]

export const AFFILIATE_STATS = { activeAffiliates: 342, partnerSales: 8_400_000, platformFee: 30.5, internationalFee: 7 }
