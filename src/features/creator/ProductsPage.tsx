import { ArrowRight, BarChart3, Globe, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { KitPage, KitPageHeader } from '@/components/ui/KitPage'
import { KitButton } from '@/components/ui/PaymentKit'
import { useFormatMoney } from '@/hooks/useFormatMoney'
import { cn } from '@/lib/cn'
import { creatorBuilderPath, creatorPreviewPath, creatorProductSalesPath } from '@/routes/paths'
import { ProductArt } from './components/CreatorBits'
import { NewProductModal } from './components/NewProductModal'
import { PRODUCTS, productTotals } from './data'

/** Products & courses: every digital product with its status, price and sales. Sample data for now (./data). */
export default function ProductsPage() {
  const money = useFormatMoney()
  const navigate = useNavigate()
  const [choosing, setChoosing] = useState(false)
  return <KitPage>
    <KitPageHeader title="Products & courses" subtitle="Create digital experiences your audience will love."
      actions={<button type="button" onClick={() => navigate(creatorPreviewPath('ebook'))} className="inline-flex items-center gap-2 self-start rounded-lg border border-border bg-white px-3.5 py-2 text-[11px] font-extrabold hover:bg-muted md:self-auto">View storefront <Globe size={13}/></button>}/>

    <section className="flex flex-col gap-4 rounded-2xl border border-border bg-white p-6 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <span className="rounded-full bg-[#E8F2FF] px-2.5 py-1 text-[9px] font-extrabold text-[#1367D8]">{PRODUCTS.length + 1} products</span>
        <h2 className="mt-4 text-xl font-medium tracking-[-0.02em]">Create once. Keep earning.</h2>
        <p className="mt-1.5 text-[11px] text-muted-foreground">Publish digital downloads and courses with payment, delivery, and insights built in.</p>
      </div>
      <KitButton onClick={() => setChoosing(true)} className="self-start sm:self-auto">New product <ArrowRight size={13}/></KitButton>
    </section>

    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2 xl:grid-cols-3">
      {PRODUCTS.map(product => {
        const course = product.kind === 'course'
        const totals = productTotals(product.id)
        return <article key={product.id} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-white">
          <div className="relative">
            <ProductArt kind={product.kind} title={product.title}/>
            {product.status === 'Published' && <span className="absolute right-3 top-3 rounded-full bg-accent px-2 py-0.5 text-[9px] font-extrabold text-brand">Published</span>}
          </div>
          <div className="flex flex-1 flex-col p-5">
            <p className="text-[9px] font-extrabold uppercase tracking-[.12em] text-brand">{course ? `Course · ${product.status}` : 'E-book'}</p>
            <h3 className="mt-2 text-base font-medium">{product.title}</h3>
            <p className="mt-1 text-[10px] text-muted-foreground">{product.summary}</p>
            <div className="mt-auto flex items-end justify-between gap-3 pt-5">
              <p className="text-sm font-extrabold">{course ? `${product.progress}% complete` : money(product.price)}</p>
              <p className="text-[9px] text-muted-foreground">{course ? `${product.lessons} lessons` : `${totals.sales} sales · ${money(totals.revenue)}`}</p>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => navigate(creatorProductSalesPath(product.id))} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary text-[11px] font-extrabold text-white hover:bg-black">
                <BarChart3 size={13}/>View sales
              </button>
              <button type="button" onClick={() => navigate(course ? creatorBuilderPath('course') : creatorPreviewPath('ebook'))} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-border text-[11px] font-extrabold hover:bg-muted">
                {course ? 'Continue building' : <>Sales page <Globe size={13}/></>}
              </button>
            </div>
          </div>
        </article>
      })}

      <button type="button" onClick={() => setChoosing(true)} className={cn('flex min-h-[320px] flex-col justify-center rounded-2xl border border-dashed border-[#F3D9BE] bg-[#FFFAF4] p-7 text-left transition-colors hover:border-secondary')}>
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#FFEBD5] text-secondary"><Sparkles size={18}/></span>
        <span className="mt-5 block max-w-[220px] text-lg font-medium leading-snug">Turn your next idea into income</span>
        <span className="mt-2 block text-[10px] text-muted-foreground">Create an e-book, course, template, or download.</span>
        <span className="mt-5 inline-flex items-center gap-1 text-[11px] font-extrabold text-brand">Start creating <ArrowRight size={12}/></span>
      </button>
    </div>
    <NewProductModal open={choosing} onClose={() => setChoosing(false)}/>
  </KitPage>
}
