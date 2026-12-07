import { ArrowRight, BookOpen, ChevronRight, FileText, Globe, Play, Sparkles } from 'lucide-react'
import { useNavigate } from 'react-router'
import { KitPage, KitPageHeader } from '@/components/ui/KitPage'
import { useFormatMoney } from '@/hooks/useFormatMoney'
import { cn } from '@/lib/cn'
import { creatorBuilderPath, creatorPreviewPath, paths } from '@/routes/paths'
import { CreatorHero, heroPrimary, heroSecondary, ProductArt } from './components/CreatorBits'
import { AUDIENCE_GROWTH, CREATOR_STATS, INSIGHT, PRODUCTS } from './data'

/** Creator home: what's selling, what to make next, and who's showing interest. Sample data for now (./data). */
export default function CreatorHomePage() {
  const money = useFormatMoney()
  const navigate = useNavigate()
  const stats = [
    { label: 'Creator revenue', value: money(CREATOR_STATS.revenue), note: CREATOR_STATS.revenueChange, tone: 'text-brand' },
    { label: 'Product sales', value: CREATOR_STATS.sales.toLocaleString(), note: `Across ${CREATOR_STATS.products} products`, tone: 'text-muted-foreground' },
    { label: 'Audience', value: CREATOR_STATS.audience.toLocaleString(), note: CREATOR_STATS.audienceChange, tone: 'text-brand' },
    { label: 'Store conversion', value: `${CREATOR_STATS.conversion}%`, note: `From ${CREATOR_STATS.visits.toLocaleString()} visits`, tone: 'text-muted-foreground' },
  ]
  const makers = [
    { title: 'Digital product', text: 'E-books, guides, templates', icon: BookOpen, tone: 'bg-[#FFF1E0] text-[#C25E00]', onClick: () => navigate(creatorBuilderPath('ebook')) },
    { title: 'Online course', text: 'Lessons, video and downloads', icon: Play, tone: 'bg-[#E8F2FF] text-[#1367D8]', onClick: () => navigate(creatorBuilderPath('course')) },
    { title: 'Smart invoice', text: 'Send and get paid instantly', icon: FileText, tone: 'bg-accent text-brand', onClick: () => navigate(paths.invoiceNew) },
  ]
  const peak = Math.max(...AUDIENCE_GROWTH)

  return <KitPage>
    <KitPageHeader title="Creator home" subtitle="Build, sell, and grow from one joyful workspace."
      actions={<button type="button" onClick={() => navigate(creatorPreviewPath('ebook'))} className="inline-flex items-center gap-2 self-start rounded-lg border border-border bg-white px-3.5 py-2 text-[11px] font-extrabold hover:bg-muted md:self-auto">View storefront <Globe size={13}/></button>}/>

    <CreatorHero
      chip="Creator studio"
      title="Your ideas deserve a beautiful place to grow."
      text="Sell digital products, teach what you know, and turn every curious visitor into a lasting audience."
      actions={<>
        <button type="button" onClick={() => navigate(paths.creatorProducts)} className={heroPrimary}>Create a product <ArrowRight size={13}/></button>
        <button type="button" onClick={() => navigate(creatorPreviewPath('ebook'))} className={heroSecondary}>View your storefront <Globe size={13}/></button>
      </>}
      art={<div className="relative h-full">
        <span className="absolute right-[46%] top-6 rounded-full bg-white px-2.5 py-1 text-[9px] font-extrabold text-[#1E1E1E] shadow">+ 18 new orders</span>
        <div className="absolute right-10 top-14 flex w-[190px] rotate-[3deg] items-center gap-3 rounded-xl border border-white/15 bg-white/10 p-2.5 backdrop-blur">
          <ProductArt kind="ebook" title="The Quiet Advantage" size="thumb"/>
          <div className="min-w-0"><p className="text-[7px] text-white/60">Featured release</p><p className="truncate text-[10px] font-extrabold">The Quiet Advantage</p><p className="mt-2 text-[9px] font-extrabold text-secondary">{money(PRODUCTS[0].price)}</p></div>
        </div>
        <span className="absolute bottom-12 right-10 rounded-full bg-[#FFE0C2] px-2.5 py-1 text-[9px] font-extrabold text-[#8F4A00]">{CREATOR_STATS.audience.toLocaleString()} readers</span>
      </div>}
    />

    <section className="grid grid-cols-2 overflow-hidden rounded-2xl border border-border bg-white lg:grid-cols-4">
      {stats.map((stat, index) => <div key={stat.label} className={cn('min-w-0 p-5', index % 2 === 1 && 'border-l border-border', index > 1 && 'border-t border-border lg:border-t-0', index === 2 && 'lg:border-l')}>
        <p className="text-[10px] text-muted-foreground">{stat.label}</p>
        <p className="mt-2 text-lg font-extrabold [overflow-wrap:anywhere] sm:text-xl">{stat.value}</p>
        <p className={cn('mt-1 text-[9px] font-bold', stat.tone)}>{stat.note}</p>
      </div>)}
    </section>

    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
      <section className="min-w-0 overflow-hidden rounded-2xl border border-border bg-white">
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div><h2 className="text-sm font-extrabold">Your products</h2><p className="mt-0.5 text-[10px] text-muted-foreground">What your audience is loving right now.</p></div>
          <button type="button" onClick={() => navigate(paths.creatorProducts)} className="inline-flex items-center gap-1 text-[11px] font-extrabold text-brand hover:underline">Manage all <ArrowRight size={12}/></button>
        </div>
        {PRODUCTS.map(product => <button key={product.id} type="button" onClick={() => navigate(paths.creatorProducts)} className="flex w-full items-center gap-4 border-b border-border px-5 py-4 text-left last:border-0 hover:bg-muted/40">
          <ProductArt kind={product.kind} title={product.title} size="thumb"/>
          <div className="min-w-0 flex-1">
            <span className={cn('rounded-full px-2 py-0.5 text-[9px] font-extrabold', product.status === 'Published' ? 'bg-accent text-brand' : 'bg-[#FFF7DF] text-[#8F5F00]')}>{product.status === 'Published' ? 'Live' : 'Draft'}</span>
            <p className="mt-1.5 truncate text-xs font-extrabold">{product.title}</p>
            <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{product.kind === 'course' ? `Video course · ${product.lessons} lessons` : `E-book · ${money(product.price)}`}</p>
          </div>
          <div className="hidden w-16 text-center sm:block"><p className="text-xs font-extrabold">{product.sales || '—'}</p><p className="text-[9px] text-muted-foreground">sales</p></div>
          <div className="hidden w-24 sm:block"><p className="text-xs font-extrabold">{product.kind === 'course' ? `${product.progress}%` : money(product.revenue)}</p><p className="text-[9px] text-muted-foreground">{product.kind === 'course' ? 'complete' : 'net revenue'}</p></div>
          <ChevronRight size={15} className="shrink-0 text-muted-foreground"/>
        </button>)}
      </section>

      <section className="min-w-0 rounded-2xl border border-border bg-white p-5">
        <h2 className="text-sm font-extrabold">Make something</h2>
        <p className="mt-0.5 text-[10px] text-muted-foreground">Start small. Share it today.</p>
        <div className="mt-4 flex flex-col gap-2.5">
          {makers.map(maker => <button key={maker.title} type="button" onClick={maker.onClick} className="flex w-full items-center gap-3 rounded-xl bg-[#F8F8F7] p-3 text-left hover:bg-muted">
            <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg', maker.tone)}><maker.icon size={16}/></span>
            <span className="min-w-0 flex-1"><span className="block text-xs font-extrabold">{maker.title}</span><span className="block truncate text-[10px] text-muted-foreground">{maker.text}</span></span>
            <ChevronRight size={15} className="shrink-0 text-muted-foreground"/>
          </button>)}
        </div>
      </section>
    </div>

    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <section className="min-w-0 rounded-2xl border border-border bg-white p-5">
        <div className="flex items-start justify-between gap-3">
          <div><h2 className="text-sm font-extrabold">Your audience is growing</h2><p className="mt-0.5 text-[10px] text-muted-foreground">Subscribers and buyers from the last 30 days.</p></div>
          <span className="rounded-full bg-accent px-2 py-0.5 text-[9px] font-extrabold text-brand">+12.6%</span>
        </div>
        <div className="mt-6 flex h-[150px] items-end gap-1.5 sm:gap-2" role="img" aria-label="Audience growth over the last 30 days, rising">
          {AUDIENCE_GROWTH.map((value, index) => <span key={index} className={cn('flex-1 rounded-t-sm', index === AUDIENCE_GROWTH.length - 1 ? 'bg-secondary' : 'bg-[#FFD9B3]')} style={{ height: `${(value / peak) * 100}%` }}/>)}
        </div>
        <div className="mt-2 flex justify-between text-[9px] text-muted-foreground"><span>30 days ago</span><span>Today</span></div>
      </section>

      <section className="hero-gradient min-w-0 rounded-2xl p-6 text-white">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-white/10 text-secondary"><Sparkles size={16}/></span>
        <p className="mt-4 text-[9px] font-extrabold uppercase tracking-[.14em] text-secondary">MyCliq insight</p>
        <p className="mt-2 text-lg font-medium leading-snug">{INSIGHT.interested} readers showed interest but haven’t bought yet.</p>
        <p className="mt-2 text-[11px] text-white/60">Send a warm follow-up and offer a preview chapter.</p>
        <button type="button" onClick={() => navigate(paths.campaignNew)} className={cn(heroSecondary, 'mt-6')}>Create campaign <ArrowRight size={13}/></button>
      </section>
    </div>
  </KitPage>
}
