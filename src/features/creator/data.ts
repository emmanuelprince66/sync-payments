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

// ─── Sales of one product (Products & courses → a product's sales page) ─────

export type SaleStatus = 'Completed' | 'Pending' | 'Refunded'
export type SaleMethod = 'Card' | 'Bank transfer'

export type ProductSale = {
  id: string
  reference: string
  buyer: string
  email: string
  /** ISO date-time. */
  date: string
  amount: number
  method: SaleMethod
  status: SaleStatus
  /** Who sent the buyer: empty for the creator's own link, otherwise the affiliate's name. */
  affiliate: string
  /** What the affiliate earned on this sale. */
  commission: number
}

const BUYERS = [
  ['Chiamaka Obi', 'chiamaka.obi@gmail.com'], ['Tunde Bakare', 'tunde.b@yahoo.com'], ['Halima Yusuf', 'halimay@outlook.com'],
  ['Emeka Nwosu', 'emeka.nwosu@gmail.com'], ['Funke Adeyemi', 'funke.ade@gmail.com'], ['Ibrahim Sani', 'ibrahim.sani@icloud.com'],
  ['Ngozi Eze', 'ngozieze@gmail.com'], ['Daniel Okafor', 'dan.okafor@gmail.com'], ['Aisha Bello', 'aisha.bello@yahoo.com'],
  ['Kunle Afolabi', 'kunle.afo@gmail.com'], ['Blessing Udo', 'blessing.udo@gmail.com'], ['Seyi Ogunleye', 'seyi.o@outlook.com'],
  ['Zainab Musa', 'zainab.musa@gmail.com'], ['Victor Etim', 'victor.etim@gmail.com'], ['Ada Chukwu', 'ada.chukwu@icloud.com'],
  ['Femi Lawal', 'femi.lawal@gmail.com'], ['Grace Okon', 'grace.okon@yahoo.com'], ['Yusuf Garba', 'yusuf.garba@gmail.com'],
] as const
const AFFILIATES = ['', '', '', 'Tolu Reads', '', 'Kemi Writes', '', '']
/** How many days ago each sample sale happened: busy days and quiet days, like a real launch. */
const SALE_DAYS = [0, 0, 1, 2, 2, 2, 3, 5, 5, 6, 7, 7, 7, 7, 9, 10, 10, 12, 13, 13, 15, 18, 22, 27]

/** A steady, repeatable spread of sales over the last 30 days: the same list on every visit. */
function sampleSales(productId: string, price: number, count: number, commissionRate: number): ProductSale[] {
  const now = Date.now()
  return Array.from({ length: count }, (_, index) => {
    const [buyer, email] = BUYERS[(index * 7) % BUYERS.length]
    const affiliate = AFFILIATES[(index * 3) % AFFILIATES.length]
    const status: SaleStatus = index === 4 ? 'Refunded' : index === 1 ? 'Pending' : 'Completed'
    const hoursAgo = SALE_DAYS[index % SALE_DAYS.length] * 24 + ((index * 37) % 11)
    return {
      id: `${productId}-s${index + 1}`,
      reference: `SYN-${(830_412 - index * 1_379).toString(36).toUpperCase()}`,
      buyer,
      email,
      date: new Date(now - hoursAgo * 3_600_000).toISOString(),
      amount: price,
      method: index % 3 === 0 ? 'Bank transfer' : 'Card',
      status,
      affiliate,
      commission: affiliate ? Math.round(price * commissionRate) : 0,
    }
  })
}

/** Sales per product (sample). Drafts have none until they are published. */
export const PRODUCT_SALES: Record<string, ProductSale[]> = {
  p1: sampleSales('p1', 12_900, 24, 0.25),
  p2: [],
}

/** Visits to each product's sales page in the last 30 days (sample), for the conversion rate. */
export const PRODUCT_VISITS: Record<string, number> = { p1: 1_684, p2: 0 }

/** A product's completed sales and what they brought in, from the same list its sales page shows. */
export const productTotals = (productId: string) => {
  const paid = (PRODUCT_SALES[productId] ?? []).filter(sale => sale.status === 'Completed')
  return { sales: paid.length, revenue: paid.reduce((total, sale) => total + sale.amount, 0) }
}
