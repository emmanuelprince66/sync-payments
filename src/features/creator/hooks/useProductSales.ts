import { useMemo, useState } from 'react'
import { isCreatorLive, useCreatorAudience, useCreatorProduct, useCreatorProfile } from '@/api/creator'
import { useDebounce } from '@/hooks/useDebounce'
import { formatMoney } from '@/lib/money'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useFormatMoney } from '@/hooks/useFormatMoney'
import { isoDay } from '@/lib/format'
import { creatorBuilderPath, paths } from '@/routes/paths'
import { publicPageUrl, useOpenStorefront } from '../previewTab'
import { PRODUCT_SALES, PRODUCT_VISITS, PRODUCTS, type ProductSale, type SaleStatus } from '../data'
import { isReloading } from '@/lib/query-state'

export type SalesFilter = 'ALL' | SaleStatus | 'AFFILIATE'

export const SALES_FILTERS: readonly { value: SalesFilter; label: string }[] = [
  { value: 'ALL', label: 'All sales' },
  { value: 'Completed', label: 'Completed' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Refunded', label: 'Refunded' },
  { value: 'AFFILIATE', label: 'From affiliates' },
]

const CHART_DAYS = 14

/** One product's sales page: totals, the last 14 days, direct vs affiliate, and every sale. Sample data (../data). */
export function useProductSales(productId: string | undefined) {
  const navigate = useNavigate()
  const money = useFormatMoney()
  const live = isCreatorLive()
  const openStorefront = useOpenStorefront(live)
  const product = live ? null : PRODUCTS.find(item => item.id === productId) ?? null
  const sales = useMemo(() => (product ? PRODUCT_SALES[product.id] ?? [] : []), [product])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<SalesFilter>('ALL')
  const [selected, setSelected] = useState<ProductSale | null>(null)

  const summary = useMemo(() => {
    const paid = sales.filter(sale => sale.status === 'Completed')
    const gross = paid.reduce((total, sale) => total + sale.amount, 0)
    const commission = paid.reduce((total, sale) => total + sale.commission, 0)
    const refunded = sales.filter(sale => sale.status === 'Refunded')
    const pending = sales.filter(sale => sale.status === 'Pending')
    const viaAffiliate = paid.filter(sale => sale.affiliate)
    const visits = product ? PRODUCT_VISITS[product.id] ?? 0 : 0
    return {
      gross: money(gross),
      net: money(gross - commission),
      commission: money(commission),
      sold: paid.length.toLocaleString(),
      pendingNote: pending.length ? `${pending.length} payment${pending.length === 1 ? '' : 's'} pending` : 'All payments settled',
      refunds: refunded.length.toLocaleString(),
      refundNote: refunded.length ? `${money(refunded.reduce((total, sale) => total + sale.amount, 0))} returned` : 'No refunds',
      conversion: visits ? `${((paid.length / visits) * 100).toFixed(1)}%` : '0%',
      visitsNote: `${visits.toLocaleString()} page visits`,
      direct: { count: paid.length - viaAffiliate.length, amount: money(gross - viaAffiliate.reduce((total, sale) => total + sale.amount, 0)) },
      affiliate: { count: viaAffiliate.length, amount: money(viaAffiliate.reduce((total, sale) => total + sale.amount, 0)) },
      affiliateShare: paid.length ? Math.round((viaAffiliate.length / paid.length) * 100) : 0,
    }
  }, [sales, product, money])

  /** Completed sales per day for the last 14 days, oldest first. */
  const chart = useMemo(() => {
    const days = Array.from({ length: CHART_DAYS }, (_, index) => {
      const date = new Date()
      date.setDate(date.getDate() - (CHART_DAYS - 1 - index))
      return { key: isoDay(date), label: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), amount: 0, count: 0 }
    })
    for (const sale of sales) {
      if (sale.status !== 'Completed') continue
      const day = days.find(item => item.key === isoDay(new Date(sale.date)))
      if (day) { day.amount += sale.amount; day.count += 1 }
    }
    const max = Math.max(1, ...days.map(day => day.amount))
    return days.map(day => ({ ...day, height: Math.round((day.amount / max) * 100), money: money(day.amount) }))
  }, [sales, money])

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase()
    return sales.filter(sale => {
      if (filter === 'AFFILIATE' ? !sale.affiliate : filter !== 'ALL' && sale.status !== filter) return false
      return !query || [sale.buyer, sale.email, sale.reference, sale.affiliate].some(value => value.toLowerCase().includes(query))
    })
  }, [sales, search, filter])

  const exportCsv = () => {
    if (!rows.length || !product) { toast.info('There are no sales to export for these filters.'); return }
    const header = ['Reference', 'Buyer', 'Email', 'Date', 'Amount', 'Payment method', 'Status', 'Affiliate', 'Commission']
    const cell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`
    const lines = rows.map(sale => [sale.reference, sale.buyer, sale.email, new Date(sale.date).toLocaleString('en-GB'), sale.amount, sale.method, sale.status, sale.affiliate || 'Direct', sale.commission].map(cell).join(','))
    const blob = new Blob([[header.map(cell).join(','), ...lines].join('\n')], { type: 'text/csv' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `${product.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-sales.csv`
    link.click()
    URL.revokeObjectURL(link.href)
  }

  // Live: the product's own totals, and its paying customers from the audience endpoint (no order list yet).
  const liveProduct = useCreatorProduct(live ? productId ?? null : null)
  const handle = useCreatorProfile().data?.handle ?? ''
  const [buyerSearch, setBuyerSearch] = useState('')
  const [buyerPage, setBuyerPage] = useState(1)
  const buyerTerm = useDebounce(buyerSearch, 400)
  const buyers = useCreatorAudience({ productId, status: 'Customer', search: buyerTerm || undefined, page: buyerPage }, live && Boolean(productId))
  const liveInfo = liveProduct.data && {
    product: liveProduct.data,
    /** Where buyers open this product ('' until the creator has a link name). */
    url: handle && liveProduct.data.slug ? publicPageUrl(handle, liveProduct.data.slug) : '',
    kind: liveProduct.data.type === 'COURSE' ? 'course' as const : 'ebook' as const,
    price: formatMoney(liveProduct.data.price, liveProduct.data.currency),
    sales: liveProduct.data.salesCount.toLocaleString(),
    net: formatMoney(liveProduct.data.netRevenue, liveProduct.data.currency),
    kpis: buyers.data?.kpis,
    buyers: buyers.data?.people ?? [],
    buyersTotal: buyers.data?.total ?? 0,
    buyersLoading: isReloading(buyers),
  }

  return {
    live,
    liveLoading: live && liveProduct.isLoading,
    liveError: live && liveProduct.isError ? liveProduct.error.message : '',
    liveInfo: liveInfo || null,
    buyerSearch,
    setBuyerSearch: (value: string) => { setBuyerSearch(value); setBuyerPage(1) },
    buyerPage,
    setBuyerPage,
    product,
    hasSales: sales.length > 0,
    summary,
    chart,
    rows,
    search,
    setSearch,
    filter,
    setFilter,
    selected,
    open: setSelected,
    close: () => setSelected(null),
    exportCsv,
    money,
    back: () => navigate(paths.creatorProducts),
    preview: () => openStorefront(liveProduct.data?.slug ?? '', product?.kind === 'course' ? 'course' : 'ebook'),
    edit: () => navigate(live && liveProduct.data
      ? `${creatorBuilderPath(liveProduct.data.type === 'COURSE' ? 'course' : 'ebook')}?id=${liveProduct.data.id}`
      : creatorBuilderPath(product?.kind === 'course' ? 'course' : 'ebook')),
  }
}

export type ProductSalesModel = ReturnType<typeof useProductSales>
