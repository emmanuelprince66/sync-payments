import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiRequest } from '@/lib/api-client'
import { useCurrentBusinessId } from './business'
import { queryKeys } from './query-keys'
import { useBusinessBanks } from './transactions'
import { walletSummaryOptions } from './wallet'
import { apiFormRequest, asRecord, at, isLive, listFrom, num, str } from './http'

/**
 * Creator Studio (Create & sell), base `creator/`. Every authenticated call is keyed on the business.
 * Live only when VITE_CREATOR_API=on (see config/env): until the endpoints reach the live API the screens
 * keep their sample data, so nothing here runs.
 */
/** Real creator API whenever the app talks to the real backend (sample data only in mock sign-in mode). */
export const isCreatorLive = () => isLive()

// ─── Types ──────────────────────────────────────────────────────────────────

export type CreatorProductType = 'EBOOK' | 'COURSE'
export type CreatorProductStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
export type CreatorTemplate = 'EDITORIAL_STORY' | 'BOLD_LAUNCH'
export type MediaRole = 'PRIMARY_COVER' | 'BOOK_MOCKUP' | 'INTERIOR_DETAIL' | 'COURSE_THUMBNAIL'
export type TestimonialStatus = 'PENDING' | 'APPROVED' | 'HIDDEN'

export type CreatorProfile = {
  handle: string
  displayName: string
  tagline: string
  bio: string
  avatar: string
  affiliateSalesEnabled: boolean
  isAffiliate: boolean
  defaultCurrency: string
  brandColor: string
  storeTheme: string
  payTransactionCharges: boolean
}

export type ProductMedia = { id: string; url: string; role: MediaRole; position: number }
export type ProductModule = { id: string; title: string; url: string; position: number }

export type CreatorProduct = {
  id: string
  type: CreatorProductType
  title: string
  slug: string
  promise: string
  description: string
  takeaways: string[]
  status: CreatorProductStatus
  featured: boolean
  currency: string
  price: number
  compareAt: number
  currencies: string[]
  bnpl: boolean
  template: CreatorTemplate
  brandColor: string
  collectTestimonials: boolean
  affiliateEnabled: boolean
  affiliateCommission: number
  deliverable: string
  freePreview: string
  media: ProductMedia[]
  modules: ProductModule[]
  cover: string
  salesCount: number
  netRevenue: number
  completion: number
  /** Reviews waiting for the creator to approve or hide. */
  pendingReviews: number
}

/** One order of a product, as far as payouts go. `settled` is null when the backend doesn't say. */
export type CreatorOrder = { id: string; reference: string; paid: boolean; bnpl: boolean; settled: boolean | null; net: number | null; currency: string }

export type Testimonial = { id: string; name: string; rating: number; comment: string; status: TestimonialStatus; createdAt: string }

export type CreatorDashboard = {
  revenue: number
  revenueByCurrency: Record<string, number>
  revenueGrowth: number
  sales: number
  activeProducts: number
  audience: number
  audienceNew: number
  audienceGrowth: number
  conversion: number
  visits: number
  newOrders: number
  featured: CreatorProduct | null
  products: CreatorProduct[]
  audienceChart: { date: string; count: number }[]
  unboughtInterest: number
}

export type AudiencePerson = { name: string; email: string; badge: string; source: string; spent: number; currency: string; lastActivity: string }
export type AudienceResult = {
  kpis: { visitors: number; interested: number; clickedBuy: number; paid: number; conversion: number }
  people: AudiencePerson[]
  total: number
}

export type MarketplaceItem = { id: string; type: CreatorProductType; title: string; creator: string; handle: string; slug: string; cover: string; price: number; currency: string; sales: number; commission: number }
export type Marketplace = { activeAffiliates: number; partnerSales: Record<string, number>; localFee: number; internationalFee: number; items: MarketplaceItem[]; total: number }
export type Promotion = { referralCode: string; link: string }
export type AffiliateEarnings = { byCurrency: Record<string, number>; totalSales: number; promotions: { title: string; sales: number; earned: number; currency: string; link: string }[] }

// ─── Readers (the API wraps results in { payload } and pages them) ────────

const body = (value: unknown): unknown => {
  const record = asRecord(value)
  return record.payload ?? record.data ?? value
}
const bool = (value: unknown) => value === true || value === 'true' || value === 1
const money = (value: unknown) => num(value)
const byCurrency = (value: unknown): Record<string, number> =>
  Object.fromEntries(Object.entries(asRecord(value)).map(([code, amount]) => [code, num(amount)]))
const totalOf = (value: unknown, rows: unknown[]) => num(asRecord(value).count ?? asRecord(value).total) || rows.length

export const mapProfile = (value: unknown): CreatorProfile => {
  const row = asRecord(body(value))
  return {
    handle: str(row.handle),
    displayName: str(row.display_name),
    tagline: str(row.tagline),
    bio: str(row.bio),
    avatar: str(row.avatar),
    affiliateSalesEnabled: bool(row.affiliate_sales_enabled),
    isAffiliate: bool(row.is_affiliate),
    defaultCurrency: str(row.default_currency) || 'NGN',
    brandColor: str(row.brand_color),
    storeTheme: str(row.store_theme),
    payTransactionCharges: bool(row.pay_transaction_charges),
  }
}

const mapMedia = (value: unknown): ProductMedia => {
  const row = asRecord(value)
  return { id: str(row.id), url: str(row.image ?? row.image_url ?? row.url), role: (str(row.role) || 'PRIMARY_COVER') as MediaRole, position: num(row.position) }
}

const mapModule = (value: unknown): ProductModule => {
  const row = asRecord(value)
  return { id: str(row.id), title: str(row.title), url: str(row.external_url), position: num(row.position) }
}

export const mapProduct = (value: unknown): CreatorProduct => {
  const row = asRecord(value)
  const media = listFrom(row.media, []).map(mapMedia).sort((a, b) => a.position - b.position)
  const modules = listFrom(row.modules, []).map(mapModule).sort((a, b) => a.position - b.position)
  const status = str(row.status).toUpperCase()
  return {
    id: str(row.id),
    type: str(row.product_type).toUpperCase() === 'COURSE' ? 'COURSE' : 'EBOOK',
    title: str(row.title),
    slug: str(row.slug),
    promise: str(row.short_promise),
    description: str(row.description),
    takeaways: Array.isArray(row.takeaways) ? row.takeaways.map(str).filter(Boolean) : [],
    status: status === 'PUBLISHED' || status === 'ARCHIVED' ? status : 'DRAFT',
    featured: bool(row.is_featured),
    currency: str(row.primary_currency) || 'NGN',
    price: money(row.primary_price),
    compareAt: money(row.compare_at_price),
    currencies: Array.isArray(row.accepted_currencies) ? row.accepted_currencies.map(str).filter(Boolean) : [],
    bnpl: bool(row.enable_bnpl ?? row.can_bnpl),
    template: str(row.template) === 'BOLD_LAUNCH' ? 'BOLD_LAUNCH' : 'EDITORIAL_STORY',
    brandColor: str(row.brand_color),
    collectTestimonials: row.collect_testimonials === undefined ? true : bool(row.collect_testimonials),
    affiliateEnabled: bool(row.affiliate_enabled),
    affiliateCommission: num(row.affiliate_commission_pct),
    deliverable: str(row.deliverable_file ?? row.deliverable_file_url),
    freePreview: str(row.free_preview_file ?? row.free_preview_file_url),
    media,
    modules,
    cover: str(row.cover_image) || media[0]?.url || '',
    salesCount: num(row.sales_count),
    netRevenue: money(row.net_revenue_total),
    completion: num(row.completion_percentage),
    pendingReviews: num(row.pending_testimonials_count),
  }
}

const mapOrder = (value: unknown): CreatorOrder => {
  const row = asRecord(value)
  const net = row.net_amount
  return {
    id: str(row.id),
    reference: str(row.reference),
    paid: str(row.status).toUpperCase() === 'PAID',
    bnpl: str(row.payment_method).toUpperCase() === 'BNPL',
    settled: typeof row.wallet_settled === 'boolean' ? row.wallet_settled : null,
    net: net === undefined || net === null ? null : money(net),
    currency: str(row.currency) || 'NGN',
  }
}

const mapTestimonial = (value: unknown): Testimonial => {
  const row = asRecord(value)
  const status = str(row.status).toUpperCase()
  return {
    id: str(row.id),
    name: str(row.author_name ?? row.name) || 'Verified buyer',
    rating: num(row.rating) || 5,
    comment: str(row.comment),
    status: status === 'APPROVED' || status === 'HIDDEN' ? status : 'PENDING',
    createdAt: str(row.created_at),
  }
}

const mapDashboard = (value: unknown): CreatorDashboard => {
  const data = asRecord(body(value))
  const kpis = asRecord(data.kpis)
  const featured = asRecord(data.featured_release)
  return {
    revenue: money(kpis.creator_revenue),
    revenueByCurrency: byCurrency(kpis.revenue_by_currency),
    revenueGrowth: num(kpis.revenue_growth_pct),
    sales: num(kpis.product_sales),
    activeProducts: num(kpis.active_products_count),
    audience: num(kpis.audience_count),
    audienceNew: num(kpis.audience_new_this_month),
    audienceGrowth: num(kpis.audience_growth_pct),
    conversion: num(kpis.store_conversion_pct),
    visits: num(kpis.total_visits),
    newOrders: num(kpis.new_orders_count),
    featured: featured.id ? mapProduct(featured) : null,
    products: listFrom(data.products, []).map(mapProduct),
    audienceChart: listFrom(data.audience_chart, []).map(point => ({ date: str(asRecord(point).date), count: num(asRecord(point).count) })),
    unboughtInterest: num(asRecord(data.insight).unbought_interest_count),
  }
}

const mapAudience = (value: unknown): AudienceResult => {
  const data = asRecord(body(value))
  const kpis = asRecord(data.kpis)
  const people = listFrom(data.people, ['results', 'data'])
  return {
    kpis: { visitors: num(kpis.storefront_visitors), interested: num(kpis.showed_interest), clickedBuy: num(kpis.clicked_buy), paid: num(kpis.paid_customers), conversion: num(kpis.conversion_pct) },
    people: people.map(person => {
      const row = asRecord(person)
      return { name: str(row.name), email: str(row.email), badge: str(row.badge), source: str(row.source), spent: num(row.amount_spent), currency: str(row.currency) || 'NGN', lastActivity: str(row.last_activity_at) }
    }),
    total: totalOf(data.people, people),
  }
}

const mapMarketplace = (value: unknown): Marketplace => {
  const data = asRecord(body(value))
  const stats = asRecord(data.stats)
  const rows = listFrom(data.marketplace, ['results', 'data'])
  return {
    activeAffiliates: num(stats.active_affiliates_count),
    partnerSales: byCurrency(stats.partner_sales_by_currency),
    localFee: num(stats.local_fee_pct),
    internationalFee: num(stats.international_fee_pct),
    items: rows.map(item => {
      const row = asRecord(item)
      const creator = asRecord(row.creator)
      return {
        id: str(row.id ?? row.product_id),
        type: str(row.product_type).toUpperCase() === 'COURSE' ? 'COURSE' : 'EBOOK',
        title: str(row.title),
        creator: str(creator.display_name ?? row.creator_name ?? row.creator),
        handle: str(creator.handle ?? row.handle),
        slug: str(row.slug),
        cover: str(row.cover_image),
        price: money(row.primary_price ?? row.price),
        currency: str(row.primary_currency) || 'NGN',
        sales: num(row.sales_count),
        commission: num(row.affiliate_commission_pct ?? row.commission_pct),
      } satisfies MarketplaceItem
    }),
    total: totalOf(data.marketplace, rows),
  }
}

const mapEarnings = (value: unknown): AffiliateEarnings => {
  const data = asRecord(body(value))
  return {
    byCurrency: byCurrency(data.earnings_by_currency),
    totalSales: num(data.total_sales),
    promotions: listFrom(data.promotions ?? data.per_promotion, ['results']).map(item => {
      const row = asRecord(item)
      return { title: str(row.product_title ?? row.title), sales: num(row.sales_count ?? row.sales), earned: num(row.earned ?? row.commission_total), currency: str(row.currency) || 'NGN', link: str(row.promote_link) }
    }),
  }
}

// ─── Requests ───────────────────────────────────────────────────────────────

const root = 'creator/'

/** JSON, or multipart when a File is included (avatar, PDFs, images). */
const send = async (path: string, method: 'POST' | 'PATCH', payload: Record<string, unknown>) => {
  const hasFile = Object.values(payload).some(value => value instanceof File)
  if (!hasFile) return apiRequest<unknown>(path, { method, body: payload })
  const form = new FormData()
  for (const [key, value] of Object.entries(payload)) {
    if (value === undefined || value === null) continue
    if (value instanceof File) form.append(key, value)
    else if (Array.isArray(value) || typeof value === 'object') form.append(key, JSON.stringify(value))
    else form.append(key, String(value))
  }
  return apiFormRequest<unknown>(path, method, form)
}

export const creatorApi = {
  profile: async (businessId: string) => mapProfile(await apiRequest<unknown>(`${root}profile/${businessId}/`)),
  saveProfile: async (businessId: string, patch: Record<string, unknown>) => mapProfile(await send(`${root}profile/${businessId}/`, 'PATCH', patch)),

  products: async (businessId: string, filters: { status?: string; type?: string; search?: string; page?: number }) => {
    const params = new URLSearchParams()
    if (filters.status) params.set('status', filters.status)
    if (filters.type) params.set('product_type', filters.type)
    if (filters.search) params.set('search', filters.search)
    if (filters.page && filters.page > 1) params.set('page', String(filters.page))
    const data = body(await apiRequest<unknown>(`${root}products/business/${businessId}/${params.size ? `?${params}` : ''}`))
    const rows = listFrom(data, ['results', 'data', 'products', 'results.data'])
    return { products: rows.map(mapProduct), total: totalOf(data, rows) }
  },
  product: async (productId: string) => mapProduct(body(await apiRequest<unknown>(`${root}products/${productId}/`))),
  create: async (businessId: string, payload: Record<string, unknown>) => mapProduct(body(await send(`${root}products/business/${businessId}/`, 'POST', payload))),
  update: async (productId: string, patch: Record<string, unknown>) => mapProduct(body(await send(`${root}products/${productId}/`, 'PATCH', patch))),
  remove: (productId: string) => apiRequest<unknown>(`${root}products/${productId}/`, { method: 'DELETE' }),
  publish: async (productId: string) => mapProduct(body(await apiRequest<unknown>(`${root}products/${productId}/publish/`, { method: 'POST' }))),

  addMedia: async (productId: string, image: File, role: MediaRole, position: number) => {
    const form = new FormData()
    form.append('image', image)
    form.append('role', role)
    form.append('position', String(position))
    return mapMedia(body(await apiFormRequest<unknown>(`${root}products/${productId}/media/`, 'POST', form)))
  },
  removeMedia: (productId: string, mediaId: string) => apiRequest<unknown>(`${root}products/${productId}/media/${mediaId}/`, { method: 'DELETE' }),

  addModule: async (productId: string, module: { title: string; external_url: string; position: number }) => mapModule(body(await apiRequest<unknown>(`${root}products/${productId}/modules/`, { method: 'POST', body: module }))),
  updateModule: async (productId: string, moduleId: string, patch: Partial<{ title: string; external_url: string; position: number }>) => mapModule(body(await apiRequest<unknown>(`${root}products/${productId}/modules/${moduleId}/`, { method: 'PATCH', body: patch }))),
  removeModule: (productId: string, moduleId: string) => apiRequest<unknown>(`${root}products/${productId}/modules/${moduleId}/`, { method: 'DELETE' }),

  /** Every order of a product (all pages, up to 20). */
  orders: async (productId: string) => {
    const orders: CreatorOrder[] = []
    for (let page = 1; page <= 20; page += 1) {
      const response = await apiRequest<unknown>(`${root}products/${productId}/orders/${page > 1 ? `?page=${page}` : ''}`)
      const data = body(response)
      const rows = listFrom(data, ['orders.results', 'orders', 'results', 'data'])
      orders.push(...rows.map(mapOrder))
      if (!rows.length || !at(data, 'orders.links.next')) break
    }
    return orders
  },
  /** Pays sales that never reached the main account into it. The backend skips the ones already paid in. */
  reconcilePayouts: async (productId: string) => {
    const data = asRecord(body(await apiRequest<unknown>(`${root}products/${productId}/reconcile-payouts/`, { method: 'POST' })))
    return { settled: num(data.settled_count), unsettled: num(data.unsettled_count) }
  },

  testimonials: async (productId: string) => listFrom(body(await apiRequest<unknown>(`${root}products/${productId}/testimonials/`)), ['results', 'data', 'testimonials']).map(mapTestimonial),
  setTestimonial: async (productId: string, testimonialId: string, status: 'APPROVED' | 'HIDDEN') => mapTestimonial(body(await apiRequest<unknown>(`${root}products/${productId}/testimonials/${testimonialId}/`, { method: 'PATCH', body: { status } }))),

  dashboard: async (businessId: string) => mapDashboard(await apiRequest<unknown>(`${root}dashboard/${businessId}/`)),
  audience: async (businessId: string, filters: { productId?: string; status?: string; search?: string; page?: number }) => {
    const params = new URLSearchParams()
    if (filters.productId) params.set('product_id', filters.productId)
    if (filters.status) params.set('status', filters.status)
    if (filters.search) params.set('search', filters.search)
    if (filters.page && filters.page > 1) params.set('page', String(filters.page))
    return mapAudience(await apiRequest<unknown>(`${root}audience/${businessId}/${params.size ? `?${params}` : ''}`))
  },

  marketplace: async (filters: { search?: string; type?: string; page?: number }) => {
    const params = new URLSearchParams()
    if (filters.search) params.set('search', filters.search)
    if (filters.type) params.set('product_type', filters.type)
    if (filters.page && filters.page > 1) params.set('page', String(filters.page))
    return mapMarketplace(await apiRequest<unknown>(`${root}affiliates/marketplace/${params.size ? `?${params}` : ''}`))
  },
  joinAffiliates: (businessId: string) => apiRequest<unknown>(`${root}affiliates/join/${businessId}/`, { method: 'POST' }),
  /** Leave the network: the backend switches off every referral link (orders already placed still pay out). */
  leaveAffiliates: (businessId: string) => apiRequest<unknown>(`${root}affiliates/leave/${businessId}/`, { method: 'POST' }),
  promote: async (businessId: string, productId: string): Promise<Promotion> => {
    const data = asRecord(body(await apiRequest<unknown>(`${root}affiliates/promote/${businessId}/${productId}/`, { method: 'POST' })))
    return { referralCode: str(data.referral_code), link: str(data.promote_link) }
  },
  earnings: async (businessId: string) => mapEarnings(await apiRequest<unknown>(`${root}affiliates/earnings/${businessId}/`)),
}

// ─── Hooks ──────────────────────────────────────────────────────────────────

export const creatorKeys = {
  all: ['creator'] as const,
  profile: (businessId: string | null) => ['creator', 'profile', businessId] as const,
  products: (businessId: string | null, filters: object) => ['creator', 'products', businessId, filters] as const,
  product: (productId: string | null) => ['creator', 'product', productId] as const,
  testimonials: (productId: string | null) => ['creator', 'testimonials', productId] as const,
  orders: (productId: string | null) => ['creator', 'orders', productId] as const,
  dashboard: (businessId: string | null) => ['creator', 'dashboard', businessId] as const,
  audience: (businessId: string | null, filters: object) => ['creator', 'audience', businessId, filters] as const,
  marketplace: (filters: object) => ['creator', 'marketplace', filters] as const,
  earnings: (businessId: string | null) => ['creator', 'earnings', businessId] as const,
}

const useLiveBusiness = () => {
  const { businessId } = useCurrentBusinessId()
  return { businessId, enabled: isCreatorLive() && Boolean(businessId) }
}

export const useCreatorProfile = () => {
  const { businessId, enabled } = useLiveBusiness()
  // A 404 is an answer (no profile yet, or no creator API on this server): don't retry it.
  return useQuery({ queryKey: creatorKeys.profile(businessId), queryFn: () => creatorApi.profile(businessId as string), enabled, staleTime: 60_000, retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 2 })
}

export const useCreatorProducts = (filters: { status?: string; type?: string; search?: string; page?: number } = {}) => {
  const { businessId, enabled } = useLiveBusiness()
  return useQuery({ queryKey: creatorKeys.products(businessId, filters), queryFn: () => creatorApi.products(businessId as string, filters), enabled, placeholderData: keepPreviousData })
}

export const useCreatorProduct = (productId: string | null) =>
  useQuery({ queryKey: creatorKeys.product(productId), queryFn: () => creatorApi.product(productId as string), enabled: isCreatorLive() && Boolean(productId) })

export const useProductTestimonials = (productId: string | null) =>
  useQuery({ queryKey: creatorKeys.testimonials(productId), queryFn: () => creatorApi.testimonials(productId as string), enabled: isCreatorLive() && Boolean(productId) })

export const useCreatorOrders = (productId: string | null) =>
  useQuery({ queryKey: creatorKeys.orders(productId), queryFn: () => creatorApi.orders(productId as string), enabled: isCreatorLive() && Boolean(productId) })

export const useReconcilePayouts = (productId: string) => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => creatorApi.reconcilePayouts(productId),
    // Also after an error: without a reply, the money may still have moved.
    onSettled: () => Promise.all([client.invalidateQueries({ queryKey: creatorKeys.orders(productId) }), client.invalidateQueries({ queryKey: queryKeys.wallet })]),
  })
}

/** `active` is null while unknown (still loading, or the account couldn't be read). */
export type PayoutAccount = { id: string; number: string; active: boolean | null; rejected: boolean }

/** Creator sales are paid into the business's main account: neither a sub-account nor the expense one. */
export const usePayoutAccount = (): PayoutAccount => {
  const { banks } = useBusinessBanks()
  const main = banks.find(bank => bank.is_sub !== true && !bank.isExpenses)
  const { data } = useQuery({ ...walletSummaryOptions(main?.id ?? ''), enabled: isCreatorLive() && Boolean(main) })
  const active = at(data, 'results.wallet_details.is_active')
  return {
    id: main?.id ?? '',
    number: main?.account_number ?? '',
    active: typeof active === 'boolean' ? active : null,
    rejected: str(at(data, 'results.verification_status')).toUpperCase() === 'REJECTED',
  }
}

export const useCreatorDashboard = () => {
  const { businessId, enabled } = useLiveBusiness()
  return useQuery({ queryKey: creatorKeys.dashboard(businessId), queryFn: () => creatorApi.dashboard(businessId as string), enabled })
}

export const useCreatorAudience = (filters: { productId?: string; status?: string; search?: string; page?: number }, active = true) => {
  const { businessId, enabled } = useLiveBusiness()
  return useQuery({ queryKey: creatorKeys.audience(businessId, filters), queryFn: () => creatorApi.audience(businessId as string, filters), enabled: enabled && active, placeholderData: keepPreviousData })
}

export const useAffiliateMarketplace = (filters: { search?: string; type?: string; page?: number }) =>
  useQuery({ queryKey: creatorKeys.marketplace(filters), queryFn: () => creatorApi.marketplace(filters), enabled: isCreatorLive(), placeholderData: keepPreviousData })

export const useAffiliateEarnings = () => {
  const { businessId, enabled } = useLiveBusiness()
  return useQuery({ queryKey: creatorKeys.earnings(businessId), queryFn: () => creatorApi.earnings(businessId as string), enabled })
}

/** Refreshes every creator screen after a change (lists, dashboard, the product itself). */
export const useInvalidateCreator = () => {
  const client = useQueryClient()
  return () => client.invalidateQueries({ queryKey: creatorKeys.all })
}

export const useSaveCreatorProfile = () => {
  const { businessId } = useCurrentBusinessId()
  const client = useQueryClient()
  return useMutation({
    mutationFn: (patch: Record<string, unknown>) => creatorApi.saveProfile(businessId as string, patch),
    onSuccess: profile => client.setQueryData(creatorKeys.profile(businessId), profile),
  })
}

export const useDeleteCreatorProduct = () => {
  const invalidate = useInvalidateCreator()
  return useMutation({ mutationFn: creatorApi.remove, onSuccess: invalidate })
}

export const useJoinAffiliates = () => {
  const { businessId } = useCurrentBusinessId()
  const invalidate = useInvalidateCreator()
  return useMutation({ mutationFn: () => creatorApi.joinAffiliates(businessId as string), onSuccess: invalidate })
}

export const useLeaveAffiliates = () => {
  const { businessId } = useCurrentBusinessId()
  const invalidate = useInvalidateCreator()
  return useMutation({ mutationFn: () => creatorApi.leaveAffiliates(businessId as string), onSuccess: invalidate })
}

export const usePromoteProduct = () => {
  const { businessId } = useCurrentBusinessId()
  return useMutation({ mutationFn: (productId: string) => creatorApi.promote(businessId as string, productId) })
}

export const useSetTestimonial = (productId: string | null) => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'APPROVED' | 'HIDDEN' }) => creatorApi.setTestimonial(productId as string, id, status),
    // The products list shows how many are waiting.
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['creator', 'products'] })
      return client.invalidateQueries({ queryKey: creatorKeys.testimonials(productId) })
    },
  })
}

/** The publish gate's reasons ("EBOOK requires >= 2 gallery images…"), from a 400 { errors: [...] }. */
export const publishErrors = (error: unknown): string[] => {
  const data = asRecord(asRecord(error).data)
  const errors = data.errors ?? asRecord(data.payload).errors
  return Array.isArray(errors) ? errors.map(item => (typeof item === 'string' ? item : str(asRecord(item).message ?? asRecord(item).detail))).filter(Boolean) : []
}
