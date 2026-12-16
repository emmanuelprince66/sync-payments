import { ArrowRight, BookOpen, Check, Copy, Loader2, Globe, Link2, Search, ShieldCheck, Users } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { isCreatorLive, useAffiliateEarnings, useAffiliateMarketplace, useCreatorProfile, useJoinAffiliates, useLeaveAffiliates, usePromoteProduct, useSaveCreatorProfile, type Promotion } from '@/api/creator'
import { KitEmpty, KitModal } from '@/components/ui/KitExtras'
import { KitPage, KitPageHeader } from '@/components/ui/KitPage'
import { KitButton } from '@/components/ui/PaymentKit'
import { useClipboard } from '@/hooks/useClipboard'
import { useDebounce } from '@/hooks/useDebounce'
import { useFormatMoney } from '@/hooks/useFormatMoney'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { comingSoon } from './comingSoon'
import { CreatorHero, ProductArt } from './components/CreatorBits'
import { AFFILIATE_PRODUCTS, AFFILIATE_STATS } from './data'
import { useOpenStorefront } from './previewTab'
import { isReloading } from '@/lib/query-state'

const compact = (amount: number) => (amount >= 1_000_000 ? `₦${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')}m` : `₦${Math.round(amount / 1000)}k`)

type Item = { id: string; kind: 'ebook' | 'course' | 'playbook'; title: string; creator: string; cover: string; price: string; sales: number; commission: number }

/** Affiliate hub: let partners sell your products for a commission, or promote others'. Live with the creator API on, sample data otherwise. */
export default function AffiliateHubPage() {
  const money = useFormatMoney()
  const live = isCreatorLive()
  const openStorefront = useOpenStorefront(live)
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const search = useDebounce(term, 400)
  const marketplace = useAffiliateMarketplace({ search: search || undefined })
  const earnings = useAffiliateEarnings()
  const profile = useCreatorProfile()
  const saveProfile = useSaveCreatorProfile()
  const join = useJoinAffiliates()
  const leave = useLeaveAffiliates()
  const promote = usePromoteProduct()
  const [promotion, setPromotion] = useState<(Promotion & { title: string }) | null>(null)

  const products: Item[] = live
    ? (marketplace.data?.items ?? []).map(item => ({ id: item.id, kind: item.type === 'COURSE' ? 'course' : 'ebook', title: item.title, creator: item.creator, cover: item.cover, price: formatMoney(item.price, item.currency), sales: item.sales, commission: item.commission }))
    : AFFILIATE_PRODUCTS.filter(product => !term || `${product.title} ${product.creator}`.toLowerCase().includes(term)).map(product => ({ ...product, cover: '', price: money(product.price) }))
  const activeAffiliates = live ? marketplace.data?.activeAffiliates ?? 0 : AFFILIATE_STATS.activeAffiliates
  const partnerSales = live ? marketplace.data?.partnerSales.NGN ?? 0 : AFFILIATE_STATS.partnerSales
  const localFee = live ? marketplace.data?.localFee ?? 0 : AFFILIATE_STATS.platformFee
  const internationalFee = live ? marketplace.data?.internationalFee ?? 0 : AFFILIATE_STATS.internationalFee
  // Sample data: the switches just flip, so the page can be tried without the backend.
  const [sample, setSample] = useState({ sales: false, affiliate: false })
  // While a change saves, the switch already shows where it is going (and flips back if the save fails).
  const pending = saveProfile.isPending ? saveProfile.variables : undefined
  const sellingOn = live ? (pending && 'affiliate_sales_enabled' in pending ? pending.affiliate_sales_enabled === true : Boolean(profile.data?.affiliateSalesEnabled)) : sample.sales
  const leaving = leave.isPending
  const isAffiliate = live ? (join.isPending ? true : leaving ? false : Boolean(profile.data?.isAffiliate)) : sample.affiliate
  const salesBusy = Boolean(pending && 'affiliate_sales_enabled' in pending)
  const affiliateBusy = join.isPending || leaving

  const setSales = (on: boolean) => {
    if (!live) { setSample(state => ({ ...state, sales: on })); return }
    saveProfile.mutate({ affiliate_sales_enabled: on }, {
      onSuccess: () => toast.success(on ? 'Affiliate sales are on' : 'Affiliate sales are off', { description: on ? 'Turn it on for each product in its Pricing step and set the commission.' : 'Partners can no longer pick up your products.' }),
      onError: error => toast.error(on ? 'Couldn’t turn on affiliate sales' : 'Couldn’t turn off affiliate sales', { description: error.message }),
    })
  }
  const setAffiliate = (on: boolean) => {
    if (!live) { setSample(state => ({ ...state, affiliate: on })); return }
    if (on) {
      join.mutate(undefined, { onSuccess: () => toast.success('You’ve joined the affiliate network'), onError: error => toast.error('Couldn’t join', { description: error.message }) })
      return
    }
    if (!window.confirm('Leave the affiliate network? Your referral links stop earning on new sales. Orders already placed still pay your commission, and you can rejoin anytime.')) return
    leave.mutate(undefined, {
      onSuccess: () => toast.success('You’ve left the affiliate network', { description: 'Rejoin anytime, then promote a product again to turn its link back on.' }),
      onError: error => toast.error('Couldn’t leave the network', { description: error.message }),
    })
  }
  const promoteItem = (item: Item) => {
    if (!live) { comingSoon('Promoting products'); return }
    promote.mutate(item.id, { onSuccess: result => setPromotion({ ...result, title: item.title }), onError: error => toast.error('Couldn’t create your link', { description: error.message }) })
  }

  return <KitPage>
    <KitPageHeader title="Affiliate hub" subtitle="Grow sales through the MyCliq creator network."
      actions={<button type="button" onClick={() => openStorefront()} className="inline-flex items-center gap-2 self-start rounded-lg border border-border bg-white px-3.5 py-2 text-[11px] font-extrabold hover:bg-muted md:self-auto">View storefront <Globe size={13}/></button>}/>

    <CreatorHero
      chip="MyCliq Affiliate Network"
      title="Great work travels further when people share it."
      text="Let trusted partners discover your products, earn commission, and help you reach new readers and learners."
      actions={<>
        <HeroSwitch label="Affiliate sales" note={sellingOn ? 'Partners can sell your products' : 'Let partners sell your products'} on={sellingOn} busy={salesBusy} disabled={live && profile.isLoading} onChange={setSales}/>
        <HeroSwitch label="Affiliate network" note={isAffiliate ? 'You can promote other creators' : 'Earn by promoting other creators'} on={isAffiliate} busy={affiliateBusy} disabled={live && profile.isLoading} onChange={setAffiliate}/>
      </>}
      art={<div className="relative h-full">
        <span className="absolute right-[18%] top-1/2 grid h-[170px] w-[170px] -translate-y-1/2 place-items-center rounded-full border border-white/10">
          <span className="grid h-[110px] w-[110px] place-items-center rounded-full border border-white/10">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-secondary text-white shadow-[0_0_40px_rgba(255,127,0,.45)]"><Users size={20}/></span>
          </span>
        </span>
        <span className="absolute right-8 top-10 rounded-lg border border-white/15 bg-white/10 px-3 py-2 backdrop-blur"><b className="block text-sm text-secondary">{activeAffiliates.toLocaleString()}</b><span className="text-[8px] text-white/60">active affiliates</span></span>
        <span className="absolute bottom-10 right-[40%] rounded-lg border border-white/15 bg-white/10 px-3 py-2 backdrop-blur"><b className="block text-sm text-secondary">{compact(partnerSales)}</b><span className="text-[8px] text-white/60">partner sales</span></span>
      </div>}
    />

    <section className="grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-2xl border border-border bg-white md:grid-cols-3">
      <div className="flex items-center gap-3 p-5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#FFF1E0] text-[#C25E00]"><BookOpen size={16}/></span>
        <div><p className="text-[9px] text-muted-foreground">MyCliq platform fee</p><p className="text-lg font-extrabold">{localFee}% + ₦100</p><p className="text-[9px] text-muted-foreground">Naira sales. The ₦100 becomes 1.5% on higher prices</p></div>
      </div>
      <div className="flex items-center gap-3 border-t border-border p-5 md:border-l md:border-t-0">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#E8F2FF] text-[#1367D8]"><Globe size={16}/></span>
        <div><p className="text-[9px] text-muted-foreground">International fee</p><p className="text-lg font-extrabold">{internationalFee}%</p><p className="text-[9px] text-muted-foreground">Payments in supported foreign currencies</p></div>
      </div>
      <div className="flex items-center gap-3 border-t border-border bg-[#FFFBEB] p-5 md:border-l md:border-t-0">
        <ShieldCheck size={16} className="shrink-0 text-[#8F5F00]"/>
        <p className="text-[10px] leading-4 text-muted-foreground">Creator and affiliate earnings are calculated automatically for every order.</p>
      </div>
    </section>

    {live && earnings.data && (isAffiliate || earnings.data.totalSales > 0) && <section className="rounded-2xl border border-border bg-white p-5">
      <h2 className="text-sm font-extrabold">Your affiliate earnings</h2>
      <p className="mt-0.5 text-[10px] text-muted-foreground">Commission from products you promote.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        {Object.entries(earnings.data.byCurrency).length
          ? Object.entries(earnings.data.byCurrency).map(([code, amount]) => <div key={code} className="rounded-xl bg-[#FFFAF4] px-4 py-3"><p className="text-[9px] text-muted-foreground">Earned in {code}</p><p className="text-lg font-extrabold">{formatMoney(amount, code)}</p></div>)
          : <div className="rounded-xl bg-[#FFFAF4] px-4 py-3"><p className="text-[9px] text-muted-foreground">Earned</p><p className="text-lg font-extrabold">{money(0)}</p></div>}
        <div className="rounded-xl bg-[#F8F8F7] px-4 py-3"><p className="text-[9px] text-muted-foreground">Sales you made</p><p className="text-lg font-extrabold">{earnings.data.totalSales.toLocaleString()}</p></div>
      </div>
      {earnings.data.promotions.length > 0 && <ul className="mt-4 divide-y divide-border rounded-xl border border-border">
        {earnings.data.promotions.map(row => <li key={`${row.title}-${row.link}`} className="flex items-center gap-3 px-4 py-3 text-xs">
          <span className="min-w-0 flex-1"><b className="block truncate">{row.title}</b><small className="text-[10px] text-muted-foreground">{row.sales} sale{row.sales === 1 ? '' : 's'}</small></span>
          <b>{formatMoney(row.earned, row.currency)}</b>
        </li>)}
      </ul>}
    </section>}

    <section className="rounded-2xl border border-border bg-white p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="text-sm font-extrabold">Affiliate marketplace</h2><p className="mt-0.5 text-[10px] text-muted-foreground">Products approved for promotion across the MyCliq creator network.</p></div>
        <label className="flex h-10 w-full items-center gap-2 rounded-lg border border-border px-3 text-muted-foreground sm:w-60">
          <Search size={14}/>
          <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Find a product" aria-label="Find a product" className="w-full min-w-0 bg-transparent text-xs text-foreground outline-none"/>
        </label>
      </div>
      {live && isReloading(marketplace)
        ? <p className="py-10 text-center text-[11px] text-muted-foreground">Loading the marketplace…</p>
        : live && marketplace.isError
        ? <KitEmpty title="We couldn’t load the marketplace" note={marketplace.error.message} className="py-10" action={<KitButton onClick={() => void marketplace.refetch()}>Try again</KitButton>}/>
        : products.length === 0
        ? <KitEmpty title={term ? 'No products match' : 'No products to promote yet'} note={term ? 'Try another title or creator.' : 'Products appear here when creators turn on affiliate sales.'} className="py-10"/>
        : <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-3">
          {products.map(product => <article key={product.id} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border">
            {product.cover ? <div className="h-[140px] overflow-hidden bg-[#EFE8DC]"><img src={product.cover} alt="" className="block h-full w-full object-contain p-3"/></div> : <ProductArt kind={product.kind} title={product.title} size="banner"/>}
            <div className="flex flex-1 flex-col p-4">
              <span className={product.commission >= 25 ? 'self-start rounded-full bg-accent px-2 py-0.5 text-[9px] font-extrabold text-brand' : 'self-start rounded-full bg-[#E8F2FF] px-2 py-0.5 text-[9px] font-extrabold text-[#1367D8]'}>{product.commission}% commission</span>
              <h3 className="mt-2 text-xs font-extrabold">{product.title}</h3>
              <p className="mt-0.5 text-[9px] text-muted-foreground">by {product.creator}</p>
              <div className="mt-4 flex items-end justify-between"><p className="text-sm font-extrabold">{product.price}</p><p className="text-[9px] text-muted-foreground">{product.sales} sales</p></div>
              <button type="button" disabled={promote.isPending && promote.variables === product.id} onClick={() => promoteItem(product)} className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-border text-[11px] font-extrabold hover:bg-muted">Promote this product <ArrowRight size={12}/></button>
            </div>
          </article>)}
        </div>}
    </section>
    <PromoteModal promotion={promotion} onClose={() => setPromotion(null)}/>
  </KitPage>
}

function PromoteModal({ promotion, onClose }: { promotion: (Promotion & { title: string }) | null; onClose: () => void }) {
  const { copied, copy } = useClipboard()
  const link = promotion ? (promotion.link.startsWith('http') ? promotion.link : `https://${promotion.link}`) : ''
  return <KitModal open={Boolean(promotion)} onClose={onClose} title="Your promote link" icon={<Link2 size={15}/>} description={promotion ? `Share this link for “${promotion.title}”. You earn a commission on every sale it brings.` : ''} panelClassName="max-w-md">
    {promotion && <>
      <div className="flex items-center gap-2 rounded-xl border border-border bg-[#FAFAFA] p-3">
        <span className="min-w-0 flex-1 truncate text-xs font-bold">{link}</span>
        <KitButton variant="secondary" onClick={() => copy(link)}>{copied ? <><Check size={13}/>Copied</> : <><Copy size={13}/>Copy</>}</KitButton>
      </div>
      {promotion.referralCode && <p className="mt-3 text-[11px] text-muted-foreground">Referral code: <b className="text-foreground">{promotion.referralCode}</b></p>}
    </>}
  </KitModal>
}

/** An on/off setting on the dark hero: flips at once, spins while saving, and can't be pressed twice mid-save. */
function HeroSwitch({ label, note, on, busy, disabled, onChange }: { label: string; note: string; on: boolean; busy: boolean; disabled?: boolean; onChange: (on: boolean) => void }) {
  return <button type="button" role="switch" aria-checked={on} aria-busy={busy} disabled={busy || disabled} onClick={() => onChange(!on)}
    className="flex w-full items-center gap-4 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-left transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-80 aria-busy:cursor-wait sm:w-[260px]">
    <span className="min-w-0 flex-1">
      <b className="block text-xs font-extrabold text-white">{label}</b>
      <span className="mt-0.5 block text-[10px] text-white/60">{busy ? 'Saving…' : note}</span>
    </span>
    <span className={cn('relative h-6 w-11 shrink-0 rounded-full transition-colors', on ? 'bg-secondary' : 'bg-white/25')}>
      <span className={cn('absolute top-0.5 grid h-5 w-5 place-items-center rounded-full bg-white shadow transition-[left]', on ? 'left-[22px]' : 'left-0.5')}>
        {busy && <Loader2 size={12} className="animate-spin text-secondary"/>}
      </span>
    </span>
  </button>
}
