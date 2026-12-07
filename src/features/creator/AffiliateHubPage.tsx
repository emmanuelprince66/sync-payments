import { ArrowRight, BookOpen, Globe, Search, ShieldCheck, Users } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { KitEmpty } from '@/components/ui/KitExtras'
import { KitPage, KitPageHeader } from '@/components/ui/KitPage'
import { useFormatMoney } from '@/hooks/useFormatMoney'
import { creatorPreviewPath } from '@/routes/paths'
import { comingSoon } from './comingSoon'
import { CreatorHero, heroPrimary, heroSecondary, ProductArt } from './components/CreatorBits'
import { AFFILIATE_PRODUCTS, AFFILIATE_STATS } from './data'

const compact = (amount: number) => (amount >= 1_000_000 ? `₦${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')}m` : `₦${Math.round(amount / 1000)}k`)

/** Affiliate hub: let partners sell your products for a commission, or promote others'. Sample data for now (./data). */
export default function AffiliateHubPage() {
  const navigate = useNavigate()
  const money = useFormatMoney()
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const products = AFFILIATE_PRODUCTS.filter(product => !term || `${product.title} ${product.creator}`.toLowerCase().includes(term))

  return <KitPage>
    <KitPageHeader title="Affiliate hub" subtitle="Grow sales through the MyCliq creator network."
      actions={<button type="button" onClick={() => navigate(creatorPreviewPath('ebook'))} className="inline-flex items-center gap-2 self-start rounded-lg border border-border bg-white px-3.5 py-2 text-[11px] font-extrabold hover:bg-muted md:self-auto">View storefront <Globe size={13}/></button>}/>

    <CreatorHero
      chip="MyCliq Affiliate Network"
      title="Great work travels further when people share it."
      text="Let trusted partners discover your products, earn commission, and help you reach new readers and learners."
      actions={<>
        <button type="button" onClick={() => comingSoon('Affiliate sales')} className={heroPrimary}>Enable affiliate sales <ArrowRight size={13}/></button>
        <button type="button" onClick={() => comingSoon('Joining as an affiliate')} className={heroSecondary}>Join as an affiliate</button>
      </>}
      art={<div className="relative h-full">
        <span className="absolute right-[18%] top-1/2 grid h-[170px] w-[170px] -translate-y-1/2 place-items-center rounded-full border border-white/10">
          <span className="grid h-[110px] w-[110px] place-items-center rounded-full border border-white/10">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-secondary text-white shadow-[0_0_40px_rgba(255,127,0,.45)]"><Users size={20}/></span>
          </span>
        </span>
        <span className="absolute right-8 top-10 rounded-lg border border-white/15 bg-white/10 px-3 py-2 backdrop-blur"><b className="block text-sm text-secondary">{AFFILIATE_STATS.activeAffiliates}</b><span className="text-[8px] text-white/60">active affiliates</span></span>
        <span className="absolute bottom-10 right-[40%] rounded-lg border border-white/15 bg-white/10 px-3 py-2 backdrop-blur"><b className="block text-sm text-secondary">{compact(AFFILIATE_STATS.partnerSales)}</b><span className="text-[8px] text-white/60">partner sales</span></span>
      </div>}
    />

    <section className="grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-2xl border border-border bg-white md:grid-cols-3">
      <div className="flex items-center gap-3 p-5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#FFF1E0] text-[#C25E00]"><BookOpen size={16}/></span>
        <div><p className="text-[9px] text-muted-foreground">MyCliq platform fee</p><p className="text-lg font-extrabold">{AFFILIATE_STATS.platformFee}%</p><p className="text-[9px] text-muted-foreground">Nigerian e-book sales in Naira</p></div>
      </div>
      <div className="flex items-center gap-3 border-t border-border p-5 md:border-l md:border-t-0">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#E8F2FF] text-[#1367D8]"><Globe size={16}/></span>
        <div><p className="text-[9px] text-muted-foreground">International fee</p><p className="text-lg font-extrabold">{AFFILIATE_STATS.internationalFee}%</p><p className="text-[9px] text-muted-foreground">Payments in supported foreign currencies</p></div>
      </div>
      <div className="flex items-center gap-3 border-t border-border bg-[#FFFBEB] p-5 md:border-l md:border-t-0">
        <ShieldCheck size={16} className="shrink-0 text-[#8F5F00]"/>
        <p className="text-[10px] leading-4 text-muted-foreground">Creator and affiliate earnings are calculated automatically for every order.</p>
      </div>
    </section>

    <section className="rounded-2xl border border-border bg-white p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="text-sm font-extrabold">Affiliate marketplace</h2><p className="mt-0.5 text-[10px] text-muted-foreground">Products approved for promotion across the MyCliq creator network.</p></div>
        <label className="flex h-10 w-full items-center gap-2 rounded-lg border border-border px-3 text-muted-foreground sm:w-60">
          <Search size={14}/>
          <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Find a product" aria-label="Find a product" className="w-full min-w-0 bg-transparent text-xs text-foreground outline-none"/>
        </label>
      </div>
      {products.length === 0
        ? <KitEmpty title="No products match" note="Try another title or creator." className="py-10"/>
        : <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-3">
          {products.map(product => <article key={product.id} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border">
            <ProductArt kind={product.kind} title={product.title} size="banner"/>
            <div className="flex flex-1 flex-col p-4">
              <span className={product.commission >= 25 ? 'self-start rounded-full bg-accent px-2 py-0.5 text-[9px] font-extrabold text-brand' : 'self-start rounded-full bg-[#E8F2FF] px-2 py-0.5 text-[9px] font-extrabold text-[#1367D8]'}>{product.commission}% commission</span>
              <h3 className="mt-2 text-xs font-extrabold">{product.title}</h3>
              <p className="mt-0.5 text-[9px] text-muted-foreground">by {product.creator}</p>
              <div className="mt-4 flex items-end justify-between"><p className="text-sm font-extrabold">{money(product.price)}</p><p className="text-[9px] text-muted-foreground">{product.sales} sales</p></div>
              <button type="button" onClick={() => comingSoon('Promoting products')} className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-border text-[11px] font-extrabold hover:bg-muted">Promote this product <ArrowRight size={12}/></button>
            </div>
          </article>)}
        </div>}
    </section>
  </KitPage>
}
