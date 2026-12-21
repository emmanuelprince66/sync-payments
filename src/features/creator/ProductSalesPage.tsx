import { ArrowLeft, BadgePercent, Download, Globe, Link2, Loader2, PenLine, Receipt, RotateCcw, ShoppingBag, TrendingUp, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { useParams } from 'react-router'
import { KitEmpty, KitFilterPills, KitModal, KitSearch, StatTile } from '@/components/ui/KitExtras'
import { KitPage } from '@/components/ui/KitPage'
import { SampleDataBadge } from '@/components/ui/misc'
import { KitButton, StatusPill } from '@/components/ui/PaymentKit'
import { cn } from '@/lib/cn'
import { initials } from '@/lib/format'
import { formatMoney } from '@/lib/money'
import { ProductArt } from './components/CreatorBits'
import { ProductLink } from './components/ProductLink'
import { PayoutAccountNotice, ProductPayouts } from './components/Payouts'
import { ProductReviews } from './components/ProductReviews'
import type { ProductSale } from './data'
import { SALES_FILTERS, useProductSales, type ProductSalesModel } from './hooks/useProductSales'

const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** One product's sales and transactions: Products & courses → View sales. Sample data until the backend exists. */
export default function ProductSalesPage() {
  const { productId } = useParams()
  const page = useProductSales(productId)
  const { product } = page

  if (page.live) return <LiveProductSales page={page}/>

  if (!product) return <KitPage>
    <KitEmpty icon={<ShoppingBag size={18}/>} title="We couldn't find this product" note="It may have been removed." action={<KitButton onClick={page.back}>Back to products</KitButton>}/>
  </KitPage>

  const course = product.kind === 'course'
  return <KitPage>
    <button type="button" onClick={page.back} className="inline-flex items-center gap-1.5 self-start rounded-lg px-2 py-1.5 text-[11px] font-extrabold text-muted-foreground hover:bg-white hover:text-foreground"><ArrowLeft size={14}/>Products & courses</button>

    <section className="flex flex-col gap-5 rounded-2xl border border-border bg-white p-5 sm:flex-row sm:items-center sm:p-6">
      <ProductArt kind={product.kind} title={product.title} size="banner" className="w-full shrink-0 rounded-xl sm:w-[180px]"/>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[9px] font-extrabold uppercase tracking-[.12em] text-brand">{course ? 'Course' : 'E-book'}</span>
          <span className={cn('rounded-full px-2 py-0.5 text-[9px] font-extrabold', product.status === 'Published' ? 'bg-[#E8F7EF] text-[#187A42]' : 'bg-[#FFF3DF] text-[#9A5B00]')}>{product.status}</span>
          <SampleDataBadge className="!px-2 !py-0.5 !text-[8px]"/>
        </div>
        <h1 className="mt-2 text-xl font-extrabold tracking-[-0.02em] sm:text-2xl">{product.title}</h1>
        <p className="mt-1 text-xs text-muted-foreground">{product.summary}</p>
        <p className="mt-3 text-sm font-extrabold">{page.money(product.price)} <span className="text-[10px] font-semibold text-muted-foreground">per copy</span></p>
      </div>
      <div className="flex flex-wrap gap-2 sm:flex-col">
        <KitButton variant="secondary" onClick={page.preview}><Globe size={13}/>Sales page</KitButton>
        <KitButton variant="secondary" onClick={page.edit}><PenLine size={13}/>Edit product</KitButton>
      </div>
    </section>

    {!page.hasSales
      ? <section className="rounded-2xl border border-border bg-white p-6">
        <KitEmpty icon={<Receipt size={18}/>} title="No sales yet" note={product.status === 'Draft' ? 'Publish this product and share its link. Every sale and payment will show up here.' : 'Share your product link. Every sale and payment will show up here.'} action={<KitButton onClick={page.edit}>{product.status === 'Draft' ? 'Finish and publish' : 'Edit product'}</KitButton>}/>
      </section>
      : <Sales page={page}/>}

    <SaleDetails page={page}/>
  </KitPage>
}

function Sales({ page }: { page: ProductSalesModel }) {
  const { summary } = page
  return <>
    <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:gap-4 lg:grid-cols-4">
      <StatTile label="Total earned" value={summary.gross} note={`${summary.net} after affiliate fees`} icon={TrendingUp}/>
      <StatTile label="Copies sold" value={summary.sold} note={summary.pendingNote} icon={ShoppingBag} tone="blue"/>
      <StatTile label="Conversion" value={summary.conversion} note={summary.visitsNote} icon={BadgePercent} tone="amber"/>
      <StatTile label="Refunds" value={summary.refunds} note={summary.refundNote} icon={RotateCcw}/>
    </div>

    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <section className="min-w-0 rounded-2xl border border-border bg-white p-5">
        <h2 className="text-sm font-extrabold">Sales in the last 14 days</h2>
        <p className="mt-1 text-[11px] text-muted-foreground">Money from completed sales each day</p>
        <div className="mt-6 flex h-[180px] items-end gap-1.5 sm:gap-2">
          {page.chart.map(day => <div key={day.key} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end">
            <span className="pointer-events-none absolute -top-1 left-1/2 z-10 hidden -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-primary px-2 py-1 text-[9px] font-extrabold text-white group-hover:block">{day.label}: {day.money} · {day.count} sold</span>
            <div className={cn('w-full rounded-t-md transition-colors', day.amount ? 'bg-secondary group-hover:bg-[#E56F00]' : 'bg-[#F1F1F1]')} style={{ height: `${Math.max(day.height, 4)}%` }}/>
          </div>)}
        </div>
        <div className="mt-2 flex justify-between text-[9px] font-semibold text-muted-foreground"><span>{page.chart[0].label}</span><span>Today</span></div>
      </section>

      <section className="min-w-0 rounded-2xl border border-border bg-white p-5">
        <h2 className="text-sm font-extrabold">Where buyers came from</h2>
        <p className="mt-1 text-[11px] text-muted-foreground">Your own link vs. affiliates who shared it</p>
        <div className="mt-6 flex h-3 overflow-hidden rounded-full bg-[#F1F1F1]">
          <div className="bg-primary" style={{ width: `${100 - summary.affiliateShare}%` }}/>
          <div className="bg-secondary" style={{ width: `${summary.affiliateShare}%` }}/>
        </div>
        <div className="mt-5 grid gap-3">
          <SourceRow icon={<Link2 size={15}/>} tone="bg-primary text-white" label="Your link" count={summary.direct.count} amount={summary.direct.amount}/>
          <SourceRow icon={<Users size={15}/>} tone="bg-secondary text-white" label="Affiliates" count={summary.affiliate.count} amount={summary.affiliate.amount}/>
        </div>
        <p className="mt-4 rounded-xl bg-[#FFFAF4] px-3 py-2.5 text-[10px] text-muted-foreground">Affiliates earned <b className="text-foreground">{summary.commission}</b> in commission from this product.</p>
      </section>
    </div>

    <section className="overflow-hidden rounded-2xl border border-border bg-white">
      <div className="flex flex-col gap-3 border-b border-border p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="min-w-0 flex-1"><h2 className="text-sm font-extrabold">Transactions</h2><p className="mt-0.5 text-[11px] text-muted-foreground">Every payment for this product</p></div>
          <KitSearch value={page.search} onChange={page.setSearch} placeholder="Search buyer, email or reference"/>
          <KitButton variant="secondary" onClick={page.exportCsv}><Download size={14}/>Export CSV</KitButton>
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto"><KitFilterPills value={page.filter} options={SALES_FILTERS} onChange={page.setFilter}/></div>
      </div>

      {!page.rows.length
        ? <KitEmpty className="py-12" icon={<Receipt size={18}/>} title="No sales match" note="Try another search or filter."/>
        : <>
          <table className="hidden w-full text-left text-xs md:table">
            <thead className="bg-[#FAFAFA] text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
              <tr><th className="px-5 py-3">Buyer</th><th className="px-3 py-3">Date</th><th className="px-3 py-3">Source</th><th className="px-3 py-3">Method</th><th className="px-3 py-3">Status</th><th className="px-5 py-3 text-right">Amount</th></tr>
            </thead>
            <tbody>
              {page.rows.map(sale => <tr key={sale.id} onClick={() => page.open(sale)} className="cursor-pointer border-t border-border hover:bg-[#FAFAFA]">
                <td className="px-5 py-3"><Buyer sale={sale}/></td>
                <td className="px-3 py-3 text-muted-foreground">{when(sale.date)}</td>
                <td className="px-3 py-3">{sale.affiliate ? <span className="rounded-full bg-[#FFF1E4] px-2 py-0.5 text-[10px] font-extrabold text-brand">{sale.affiliate}</span> : <span className="text-muted-foreground">Your link</span>}</td>
                <td className="px-3 py-3 text-muted-foreground">{sale.method}</td>
                <td className="px-3 py-3"><StatusPill value={sale.status}/></td>
                <td className={cn('px-5 py-3 text-right font-extrabold', sale.status === 'Refunded' && 'text-muted-foreground line-through')}>{page.money(sale.amount)}</td>
              </tr>)}
            </tbody>
          </table>
          <ul className="divide-y divide-border md:hidden">
            {page.rows.map(sale => <li key={sale.id}><button type="button" onClick={() => page.open(sale)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
              <div className="min-w-0 flex-1"><Buyer sale={sale}/><p className="mt-1 pl-11 text-[10px] text-muted-foreground">{when(sale.date)} · {sale.affiliate || 'Your link'}</p></div>
              <div className="shrink-0 text-right"><p className={cn('text-xs font-extrabold', sale.status === 'Refunded' && 'text-muted-foreground line-through')}>{page.money(sale.amount)}</p><div className="mt-1"><StatusPill value={sale.status}/></div></div>
            </button></li>)}
          </ul>
        </>}
    </section>
  </>
}

/** Live: the product's totals and its paying customers (the backend has no per-order list yet). */
function LiveProductSales({ page }: { page: ProductSalesModel }) {
  const info = page.liveInfo
  if (page.liveLoading) return <KitPage><div className="grid min-h-[320px] place-items-center text-muted-foreground"><Loader2 size={22} className="animate-spin"/></div></KitPage>
  if (!info) return <KitPage>
    <KitEmpty icon={<ShoppingBag size={18}/>} title="We couldn’t open this product" note={page.liveError || 'It may have been removed.'} action={<KitButton onClick={page.back}>Back to products</KitButton>}/>
  </KitPage>
  const { product } = info
  const pages = Math.max(1, Math.ceil(info.buyersTotal / 20))
  return <KitPage>
    <button type="button" onClick={page.back} className="inline-flex items-center gap-1.5 self-start rounded-lg px-2 py-1.5 text-[11px] font-extrabold text-muted-foreground hover:bg-white hover:text-foreground"><ArrowLeft size={14}/>Products & courses</button>

    <section className="flex flex-col gap-5 rounded-2xl border border-border bg-white p-5 sm:flex-row sm:items-center sm:p-6">
      {product.cover
        ? <div className="h-[140px] w-full shrink-0 overflow-hidden rounded-xl bg-[#EFE8DC] sm:w-[180px]"><img src={product.cover} alt="" className="block h-full w-full object-contain p-3"/></div>
        : <ProductArt kind={info.kind} title={product.title} size="banner" className="w-full shrink-0 rounded-xl sm:w-[180px]"/>}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[9px] font-extrabold uppercase tracking-[.12em] text-brand">{info.kind === 'course' ? 'Course' : 'E-book'}</span>
          <span className={cn('rounded-full px-2 py-0.5 text-[9px] font-extrabold', product.status === 'PUBLISHED' ? 'bg-[#E8F7EF] text-[#187A42]' : 'bg-[#FFF3DF] text-[#9A5B00]')}>{product.status === 'PUBLISHED' ? 'Published' : product.status === 'ARCHIVED' ? 'Archived' : 'Draft'}</span>
        </div>
        <h1 className="mt-2 text-xl font-extrabold tracking-[-0.02em] sm:text-2xl">{product.title}</h1>
        <p className="mt-1 text-xs text-muted-foreground">{product.promise}</p>
        <p className="mt-3 text-sm font-extrabold">{info.price} <span className="text-[10px] font-semibold text-muted-foreground">per copy</span></p>
      </div>
      <KitButton variant="secondary" onClick={page.edit}><PenLine size={13}/>Edit product</KitButton>
    </section>

    <PayoutAccountNotice/>

    {product.status !== 'ARCHIVED' && <ProductLink url={info.url} title={product.title} published={product.status === 'PUBLISHED'} onEdit={page.edit}/>}

    <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:gap-4 lg:grid-cols-4">
      <StatTile label="You earned" value={info.net} note="After fees and affiliate commission" icon={TrendingUp}/>
      <StatTile label="Copies sold" value={info.sales} note="Completed payments" icon={ShoppingBag} tone="blue"/>
      <StatTile label="Page visitors" value={(info.kpis?.visitors ?? 0).toLocaleString()} note={`${(info.kpis?.clickedBuy ?? 0).toLocaleString()} clicked buy`} icon={Users} tone="amber"/>
      <StatTile label="Conversion" value={`${(info.kpis?.conversion ?? 0).toFixed(1)}%`} note={`${(info.kpis?.interested ?? 0).toLocaleString()} showed interest`} icon={BadgePercent}/>
    </div>

    <ProductPayouts productId={product.id}/>

    <section className="overflow-hidden rounded-2xl border border-border bg-white">
      <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row md:items-center">
        <div className="min-w-0 flex-1"><h2 className="text-sm font-extrabold">Buyers</h2><p className="mt-0.5 text-[11px] text-muted-foreground">Everyone who paid for this product</p></div>
        <KitSearch value={page.buyerSearch} onChange={page.setBuyerSearch} placeholder="Search name or email"/>
      </div>
      {info.buyersLoading
        ? <div className="grid min-h-[160px] place-items-center text-muted-foreground"><Loader2 size={20} className="animate-spin"/></div>
        : !info.buyers.length
          ? <KitEmpty className="py-12" icon={<Receipt size={18}/>} title={page.buyerSearch ? 'No buyers match' : 'No sales yet'} note={page.buyerSearch ? 'Try another name or email.' : product.status === 'PUBLISHED' ? 'Share your product link. Every buyer will show up here.' : 'Publish this product and share its link to start selling.'}/>
          : <ul className="divide-y divide-border">
            {info.buyers.map(buyer => <li key={`${buyer.email}-${buyer.lastActivity}`} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-[9px] font-extrabold text-brand">{initials(buyer.name || buyer.email)}</span>
              <div className="min-w-0 flex-1"><p className="truncate text-xs font-extrabold">{buyer.name || buyer.email}</p><p className="truncate text-[10px] text-muted-foreground">{buyer.email}{buyer.source ? ` · ${buyer.source}` : ''}</p></div>
              <div className="shrink-0 text-right"><p className="text-xs font-extrabold">{formatMoney(buyer.spent, buyer.currency)}</p><p className="text-[10px] text-muted-foreground">{buyer.lastActivity ? when(buyer.lastActivity) : ''}</p></div>
            </li>)}
          </ul>}
      {pages > 1 && <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 text-[11px] font-bold">
        <KitButton variant="secondary" disabled={page.buyerPage <= 1} onClick={() => page.setBuyerPage(page.buyerPage - 1)}>Previous</KitButton>
        <span className="text-muted-foreground">Page {page.buyerPage} of {pages}</span>
        <KitButton variant="secondary" disabled={page.buyerPage >= pages} onClick={() => page.setBuyerPage(page.buyerPage + 1)}>Next</KitButton>
      </div>}
    </section>

    <ProductReviews productId={product.id} collecting={product.collectTestimonials} onEdit={page.edit}/>
  </KitPage>
}

function SourceRow({ icon, tone, label, count, amount }: { icon: ReactNode; tone: string; label: string; count: number; amount: string }) {
  return <div className="flex items-center gap-3 rounded-xl border border-border p-3">
    <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg', tone)}>{icon}</span>
    <div className="min-w-0 flex-1"><p className="text-xs font-extrabold">{label}</p><p className="text-[10px] text-muted-foreground">{count} sale{count === 1 ? '' : 's'}</p></div>
    <p className="text-sm font-extrabold">{amount}</p>
  </div>
}

function Buyer({ sale }: { sale: ProductSale }) {
  return <div className="flex min-w-0 items-center gap-3">
    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-[9px] font-extrabold text-brand">{initials(sale.buyer)}</span>
    <div className="min-w-0"><p className="truncate font-extrabold text-foreground">{sale.buyer}</p><p className="truncate text-[10px] text-muted-foreground">{sale.email}</p></div>
  </div>
}

function SaleDetails({ page }: { page: ProductSalesModel }) {
  const sale = page.selected
  const rows: [string, string][] = sale ? [
    ['Buyer', sale.buyer],
    ['Email', sale.email],
    ['Date', new Date(sale.date).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })],
    ['Reference', sale.reference],
    ['Payment method', sale.method],
    ['Source', sale.affiliate ? `Affiliate · ${sale.affiliate}` : 'Your link'],
    ...(sale.commission ? [['Affiliate commission', page.money(sale.commission)] as [string, string]] : []),
    ['You receive', page.money(sale.status === 'Refunded' ? 0 : sale.amount - sale.commission)],
  ] : []
  return <KitModal open={Boolean(sale)} onClose={page.close} title="Sale details" icon={<Receipt size={15}/>} panelClassName="max-w-md">
    {sale && <>
      <div className="text-center">
        <p className={cn('text-3xl font-extrabold tracking-[-0.02em]', sale.status === 'Refunded' && 'text-muted-foreground line-through')}>{page.money(sale.amount)}</p>
        <div className="mt-2 flex justify-center"><StatusPill value={sale.status}/></div>
      </div>
      <dl className="mt-6 divide-y divide-border rounded-xl border border-border">
        {rows.map(([label, value]) => <div key={label} className="flex justify-between gap-4 px-4 py-3 text-xs"><dt className="text-muted-foreground">{label}</dt><dd className="min-w-0 text-right font-extrabold [overflow-wrap:anywhere]">{value}</dd></div>)}
      </dl>
    </>}
  </KitModal>
}
