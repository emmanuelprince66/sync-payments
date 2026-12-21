import { ArrowRight, BarChart3, Globe, MessageSquareText, PenLine, Sparkles, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { isCreatorLive, useCreatorProducts, useCreatorProfile, useDeleteCreatorProduct, type CreatorProduct } from '@/api/creator'
import { KitEmpty } from '@/components/ui/KitExtras'
import { KitPage, KitPageHeader } from '@/components/ui/KitPage'
import { KitButton } from '@/components/ui/PaymentKit'
import { Skeleton } from '@/components/ui/Skeleton'
import { useFormatMoney } from '@/hooks/useFormatMoney'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { creatorBuilderPath, creatorPreviewPath, creatorProductSalesPath } from '@/routes/paths'
import { ProductArt } from './components/CreatorBits'
import { NewProductModal } from './components/NewProductModal'
import { PRODUCTS, productTotals, type ProductKind } from './data'
import { CopyLinkRow } from './components/ProductLink'
import { publicPageUrl, useOpenStorefront } from './previewTab'

type Card = {
  id: string
  kind: ProductKind
  title: string
  summary: string
  status: 'Published' | 'Draft' | 'Archived'
  cover: string
  price: string
  stats: string
  /** Courses still being built: how far along. */
  progress: number | null
  /** Reviews waiting for approval. */
  pendingReviews?: number
  /** The public link's last part, once the product is published. */
  slug?: string
}

const liveCard = (product: CreatorProduct): Card => ({
  id: product.id,
  kind: product.type === 'COURSE' ? 'course' : 'ebook',
  title: product.title || 'Untitled product',
  summary: product.promise,
  status: product.status === 'PUBLISHED' ? 'Published' : product.status === 'ARCHIVED' ? 'Archived' : 'Draft',
  cover: product.cover,
  price: formatMoney(product.price, product.currency),
  pendingReviews: product.pendingReviews,
  slug: product.status === 'PUBLISHED' ? product.slug : '',
  stats: `${product.salesCount} sale${product.salesCount === 1 ? '' : 's'} · ${formatMoney(product.netRevenue, product.currency)}`,
  progress: product.status === 'DRAFT' && product.completion < 100 ? product.completion : null,
})

/** Products & courses: every digital product with its status, price and sales. Sample data unless the creator API is on. */
export default function ProductsPage() {
  const live = isCreatorLive()
  const openStorefront = useOpenStorefront(live)
  const money = useFormatMoney()
  const navigate = useNavigate()
  const [choosing, setChoosing] = useState(false)
  const query = useCreatorProducts()
  const remove = useDeleteCreatorProduct()
  const handle = useCreatorProfile().data?.handle

  const cards: Card[] = live
    ? (query.data?.products ?? []).filter(product => product.status !== 'ARCHIVED').map(liveCard)
    : PRODUCTS.map(product => {
      const totals = productTotals(product.id)
      const course = product.kind === 'course'
      return {
        id: product.id, kind: product.kind, title: product.title, summary: product.summary, status: product.status, cover: '',
        price: money(product.price),
        stats: course ? `${product.lessons} lessons` : `${totals.sales} sales · ${money(totals.revenue)}`,
        progress: course && product.status === 'Draft' ? product.progress ?? 0 : null,
      }
    })

  const edit = (card: Card) => navigate(live ? `${creatorBuilderPath(card.kind === 'course' ? 'course' : 'ebook')}?id=${card.id}` : card.kind === 'course' ? creatorBuilderPath('course') : creatorPreviewPath('ebook'))
  const confirmDelete = (card: Card) => {
    if (!window.confirm(`Delete “${card.title}”? If anyone has bought it, it will be archived instead so buyers keep access.`)) return
    remove.mutate(card.id, { onSuccess: () => toast.success('Product removed'), onError: error => toast.error('Couldn’t delete it', { description: error.message }) })
  }

  return <KitPage>
    <KitPageHeader title="Products & courses" subtitle="Create digital experiences your audience will love."
      actions={<button type="button" onClick={() => openStorefront()} className="inline-flex items-center gap-2 self-start rounded-lg border border-border bg-white px-3.5 py-2 text-[11px] font-extrabold hover:bg-muted md:self-auto">View storefront <Globe size={13}/></button>}/>

    <section className="flex flex-col gap-4 rounded-2xl border border-border bg-white p-6 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <span className="rounded-full bg-[#E8F2FF] px-2.5 py-1 text-[9px] font-extrabold text-[#1367D8]">{cards.length} product{cards.length === 1 ? '' : 's'}</span>
        <h2 className="mt-4 text-xl font-medium tracking-[-0.02em]">Create once. Keep earning.</h2>
        <p className="mt-1.5 text-[11px] text-muted-foreground">Publish digital downloads and courses with payment, delivery, and insights built in.</p>
      </div>
      <KitButton onClick={() => setChoosing(true)} className="self-start sm:self-auto">New product <ArrowRight size={13}/></KitButton>
    </section>

    {live && query.isError
      ? <KitEmpty title="We couldn’t load your products" note={query.error.message} action={<KitButton onClick={() => void query.refetch()}>Try again</KitButton>}/>
      : <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2 xl:grid-cols-3">
        {live && query.isLoading && Array.from({ length: 2 }, (_, index) => <div key={index} className="overflow-hidden rounded-2xl border border-border bg-white"><Skeleton className="h-[176px] w-full rounded-none"/><div className="p-5"><Skeleton className="h-3 w-16"/><Skeleton className="mt-3 h-5 w-44"/><Skeleton className="mt-6 h-10 w-full"/></div></div>)}
        {cards.map(card => {
          const course = card.kind === 'course'
          return <article key={card.id} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-white">
            <div className="relative">
              {card.cover ? <div className="h-[176px] overflow-hidden bg-[#EFE8DC]"><img src={card.cover} alt="" className="block h-full w-full object-contain p-3"/></div> : <ProductArt kind={card.kind} title={card.title}/>}
              <span className={cn('absolute right-3 top-3 rounded-full px-2 py-0.5 text-[9px] font-extrabold', card.status === 'Published' ? 'bg-accent text-brand' : 'bg-[#FFF7DF] text-[#8F5F00]')}>{card.status}</span>
              {live && <button type="button" aria-label={`Delete ${card.title}`} onClick={() => confirmDelete(card)} className="absolute left-3 top-3 grid h-7 w-7 place-items-center rounded-full bg-white/90 text-muted-foreground shadow hover:text-[#C72D34]"><Trash2 size={13}/></button>}
            </div>
            <div className="flex flex-1 flex-col p-5">
              <p className="text-[9px] font-extrabold uppercase tracking-[.12em] text-brand">{course ? 'Course' : 'E-book'}</p>
              <h3 className="mt-2 text-base font-medium">{card.title}</h3>
              <p className="mt-1 text-[10px] text-muted-foreground">{card.summary}</p>
              <div className="mt-auto flex items-end justify-between gap-3 pt-5">
                <p className="text-sm font-extrabold">{card.progress !== null ? `${card.progress}% complete` : card.price}</p>
                <p className="text-[9px] text-muted-foreground">{card.stats}</p>
              </div>
              {Boolean(card.pendingReviews) && <button type="button" onClick={() => navigate(`${creatorProductSalesPath(card.id)}#reviews`)} className="mt-3 inline-flex items-center gap-1.5 self-start rounded-full bg-[#FFF3DF] px-2.5 py-1 text-[10px] font-extrabold text-[#9A5B00] hover:bg-[#FFE8C2]"><MessageSquareText size={12}/>{card.pendingReviews} review{card.pendingReviews === 1 ? '' : 's'} waiting</button>}
              {handle && card.slug && <CopyLinkRow url={publicPageUrl(handle, card.slug)}/>}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => navigate(creatorProductSalesPath(card.id))} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary text-[11px] font-extrabold text-white hover:bg-black">
                  <BarChart3 size={13}/>View sales
                </button>
                <button type="button" onClick={() => edit(card)} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-border text-[11px] font-extrabold hover:bg-muted">
                  {live ? <><PenLine size={13}/>{card.status === 'Draft' ? 'Continue' : 'Edit'}</> : course ? 'Continue building' : <>Sales page <Globe size={13}/></>}
                </button>
              </div>
            </div>
          </article>
        })}

        <button type="button" onClick={() => setChoosing(true)} className="flex min-h-[320px] flex-col justify-center rounded-2xl border border-dashed border-[#F3D9BE] bg-[#FFFAF4] p-7 text-left transition-colors hover:border-secondary">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#FFEBD5] text-secondary"><Sparkles size={18}/></span>
          <span className="mt-5 block max-w-[220px] text-lg font-medium leading-snug">Turn your next idea into income</span>
          <span className="mt-2 block text-[10px] text-muted-foreground">Create an e-book, course, template, or download.</span>
          <span className="mt-5 inline-flex items-center gap-1 text-[11px] font-extrabold text-brand">Start creating <ArrowRight size={12}/></span>
        </button>
      </div>}
    <NewProductModal open={choosing} onClose={() => setChoosing(false)}/>
  </KitPage>
}
