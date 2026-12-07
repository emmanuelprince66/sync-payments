import { Check, Copy, FileText, Globe, ImagePlus, Link2, Plus, ShieldCheck, Star, Trash2, Upload } from 'lucide-react'
import type { ReactNode } from 'react'
import { KitButton } from '@/components/ui/PaymentKit'
import { useClipboard } from '@/hooks/useClipboard'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { safeHtml } from '@/lib/safeHtml'
import { ACCENTS, CURRENCIES, type ProductDraft, type StoreTemplate } from '../draftStore'
import type { ProductBuilder } from '../hooks/useProductBuilder'
import { AFFILIATE_STATS } from '../data'
import { RichTextEditor } from './RichTextEditor'

const inputClass = 'h-11 w-full min-w-0 rounded-xl border border-border bg-[#FAFAFA] px-3 text-xs font-bold text-foreground outline-none focus:border-secondary focus:ring-2 focus:ring-secondary/10'
const labelClass = 'mb-1.5 block text-[10px] font-extrabold text-foreground'
const GALLERY_LABELS = ['Primary cover', 'Book mockup', 'Interior detail']
export const TITLE_MAX = 80

function StepHeading({ step, title, text }: { step: number; title: string; text: string }) {
  return <div className="mb-6">
    <span className="text-[10px] font-extrabold uppercase tracking-[.14em] text-secondary">Step {step}</span>
    <h2 className="mt-2 text-xl font-medium tracking-[-0.02em] sm:text-2xl">{title}</h2>
    <p className="mt-1.5 text-[11px] text-muted-foreground">{text}</p>
  </div>
}

function SectionHeading({ title, text, aside }: { title: string; text: string; aside?: ReactNode }) {
  return <div className="mb-3 mt-8 flex flex-wrap items-end justify-between gap-3">
    <div><h3 className="text-sm font-extrabold">{title}</h3><p className="mt-1 text-[10px] text-muted-foreground">{text}</p></div>
    {aside}
  </div>
}

const Pill = ({ tone = 'green', children }: { tone?: 'green' | 'amber'; children: ReactNode }) =>
  <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[9px] font-extrabold', tone === 'green' ? 'bg-[#E8F7EF] text-[#187A42]' : 'bg-[#FFF3DF] text-[#9A5B00]')}>{children}</span>

const imageFrom = (files: FileList | null) => (files?.[0] ? URL.createObjectURL(files[0]) : null)

// ─── Step 1: content ──────────────────────────────────────────────────────

export function ContentStep({ builder }: { builder: ProductBuilder }) {
  const { kind, draft, author, set, setAuthor } = builder
  const ebook = kind === 'ebook'
  return <>
    <StepHeading step={1} title={ebook ? 'Tell us about your book' : 'Shape your course'} text="This content becomes the foundation of your sellable page."/>
    <div className="grid gap-5">
      <label className="block">
        <span className={labelClass}>{ebook ? 'Book title' : 'Course name'}</span>
        <input value={draft.title} maxLength={TITLE_MAX} onChange={event => set({ title: event.target.value })} className={inputClass}/>
        <span className="mt-1 block text-right text-[9px] text-muted-foreground">{draft.title.length}/{TITLE_MAX} characters</span>
      </label>
      <label className="block">
        <span className={labelClass}>Short promise</span>
        <input value={draft.promise} onChange={event => set({ promise: event.target.value })} placeholder="The one change your buyer will feel" className={inputClass}/>
      </label>
      <div>
        <span className={labelClass}>{ebook ? 'About the book' : 'Description'}</span>
        <RichTextEditor key={kind} label={ebook ? 'About the book' : 'Description'} value={draft.about} onChange={about => set({ about })}/>
        <span className="mt-1.5 block text-[9px] text-muted-foreground">Use bold, italics, paragraphs, and bullet lists. This exact formatting appears on the storefront.</span>
      </div>
    </div>

    {ebook ? <>
      <SectionHeading title="Book gallery" text="Add at least two images. Show the cover, a spread, mockup, or detail." aside={<Pill tone={draft.images.length >= 2 ? 'green' : 'amber'}>{draft.images.length} images ready</Pill>}/>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3">
        {draft.images.map((image, index) => <label key={index} className="group relative block cursor-pointer overflow-hidden rounded-xl border border-border bg-[#F4EFE7]">
          <img src={image} alt={`${GALLERY_LABELS[index] ?? 'Gallery image'}`} className="h-52 w-full object-contain p-3 pb-12 transition-transform group-hover:scale-[1.02]"/>
          <span className="absolute inset-x-0 bottom-0 flex flex-col bg-gradient-to-t from-black/70 to-transparent p-3 text-white">
            <b className="text-[11px]">{GALLERY_LABELS[index] ?? `Image ${index + 1}`}</b>
            <small className="text-[9px] text-white/75">Click to replace</small>
          </span>
          <input type="file" accept="image/*" className="sr-only" onChange={event => { const next = imageFrom(event.target.files); if (next) set({ images: draft.images.map((item, at) => (at === index ? next : item)) }) }}/>
        </label>)}
      </div>

      <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-xl border border-border bg-white p-4 hover:border-secondary">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#FFF1E0] text-[#C25E00]">{draft.fileName ? <FileText size={18}/> : <Upload size={18}/>}</span>
        <span className="min-w-0 flex-1">
          <b className="block truncate text-xs">{draft.fileName || 'Upload the file buyers receive'}</b>
          <small className="text-[10px] text-muted-foreground">{draft.fileName ? 'Ready for delivery · click to replace' : 'PDF, EPUB or ZIP'}</small>
        </span>
        {draft.fileName && <Check size={16} className="shrink-0 text-[#187A42]"/>}
        <input type="file" accept=".pdf,.epub,.zip,application/pdf" className="sr-only" onChange={event => { const file = event.target.files?.[0]; if (file) set({ fileName: file.name }) }}/>
      </label>

      <SectionHeading title="What readers will take away" text="These appear as bullet points on your sales page."/>
      <div className="grid gap-2">
        {draft.highlights.map((highlight, index) => <div key={index} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 rounded-xl border border-border bg-white p-3 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1.4fr)_auto]">
          <span className="pt-3 text-secondary">•</span>
          <input aria-label={`Point ${index + 1} title`} value={highlight.title} onChange={event => set({ highlights: draft.highlights.map((item, at) => (at === index ? { ...item, title: event.target.value } : item)) })} className={inputClass}/>
          <input aria-label={`Point ${index + 1} detail`} value={highlight.detail} onChange={event => set({ highlights: draft.highlights.map((item, at) => (at === index ? { ...item, detail: event.target.value } : item)) })} className={cn(inputClass, 'col-start-2 sm:col-start-auto')}/>
          <button type="button" aria-label={`Remove point ${index + 1}`} onClick={() => set({ highlights: draft.highlights.filter((_, at) => at !== index) })} className="row-start-1 mt-1.5 rounded-lg p-2 text-muted-foreground hover:bg-[#FFF0F0] hover:text-[#C72D34] sm:row-start-auto"><Trash2 size={14}/></button>
        </div>)}
        {draft.highlights.length < 6 && <button type="button" onClick={() => set({ highlights: [...draft.highlights, { title: '', detail: '' }] })} className="inline-flex items-center gap-1.5 self-start rounded-lg px-2 py-1.5 text-[11px] font-extrabold text-brand hover:bg-accent"><Plus size={13}/>Add a point</button>}
      </div>

      <SectionHeading title="Author profile" text="Saved once and shown consistently across every book page."/>
      <div className="grid gap-4 rounded-2xl border border-border bg-white p-4 sm:grid-cols-[140px_minmax(0,1fr)]">
        <label className="group relative block h-36 cursor-pointer overflow-hidden rounded-xl bg-[#F4EFE7] sm:h-full">
          <img src={author.image} alt="Author" className="h-full w-full object-cover"/>
          <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/60 py-1.5 text-[10px] font-extrabold text-white"><ImagePlus size={12}/>Replace photo</span>
          <input type="file" accept="image/*" className="sr-only" onChange={event => { const next = imageFrom(event.target.files); if (next) setAuthor({ image: next }) }}/>
        </label>
        <div className="grid gap-2">
          <input aria-label="Author name" value={author.name} onChange={event => setAuthor({ name: event.target.value })} placeholder="Your name" className={inputClass}/>
          <input aria-label="Author role" value={author.role} onChange={event => setAuthor({ role: event.target.value })} placeholder="What you do" className={inputClass}/>
          <textarea aria-label="Author biography" rows={4} value={author.bio} onChange={event => setAuthor({ bio: event.target.value })} placeholder="A short story about you" className={cn(inputClass, 'h-auto py-2.5 font-semibold leading-5')}/>
        </div>
      </div>
    </> : <CourseModules builder={builder}/>}
  </>
}

function CourseModules({ builder }: { builder: ProductBuilder }) {
  const { draft, set } = builder
  const update = (id: string, patch: Partial<ProductDraft['modules'][number]>) => set({ modules: draft.modules.map(item => (item.id === id ? { ...item, ...patch } : item)) })
  return <>
    <SectionHeading title="Course modules" text="Add external Google Drive, Vimeo, YouTube, or private video links." aside={<KitButton variant="secondary" onClick={() => set({ modules: [...draft.modules, { id: `m${Date.now()}`, title: 'New lesson', url: '' }] })}><Plus size={13}/>Add module</KitButton>}/>
    <div className="grid gap-2">
      {draft.modules.map((module, index) => <div key={module.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-end gap-3 rounded-xl border border-border bg-white p-4 md:grid-cols-[auto_minmax(0,1fr)_minmax(0,1.2fr)_auto_auto]">
        <span className="pb-3 font-mono text-xs font-extrabold text-muted-foreground">{String(index + 1).padStart(2, '0')}</span>
        <label className="block min-w-0"><span className={labelClass}>Module title</span><input value={module.title} onChange={event => update(module.id, { title: event.target.value })} className={inputClass}/></label>
        <label className="col-span-2 col-start-2 block min-w-0 md:col-span-1 md:col-start-auto"><span className={labelClass}>External lesson URL</span><input type="url" value={module.url} onChange={event => update(module.id, { url: event.target.value })} placeholder="Paste Drive, Vimeo, or YouTube URL" className={inputClass}/></label>
        <span className="row-start-1 pb-2.5 md:row-start-auto"><Pill tone={module.url ? 'green' : 'amber'}>{module.url ? 'Connected' : 'Add link'}</Pill></span>
        <button type="button" aria-label={`Remove ${module.title || 'module'}`} onClick={() => set({ modules: draft.modules.filter(item => item.id !== module.id) })} className="hidden rounded-lg p-2.5 text-muted-foreground hover:bg-[#FFF0F0] hover:text-[#C72D34] md:block"><Trash2 size={14}/></button>
      </div>)}
      {draft.modules.length === 0 && <p className="rounded-xl border border-dashed border-border p-6 text-center text-[11px] text-muted-foreground">No modules yet. Add your first lesson.</p>}
    </div>
    <div className="mt-4 flex items-start gap-3 rounded-xl bg-accent p-4">
      <ShieldCheck size={18} className="mt-0.5 shrink-0 text-brand"/>
      <div><b className="text-xs">Your videos stay with your host</b><p className="mt-1 text-[10px] text-muted-foreground">MyCliq loads your external lesson URL inside the course player.</p></div>
    </div>
  </>
}

// ─── Step 2: pricing & link ───────────────────────────────────────────────

export function PricingStep({ builder }: { builder: ProductBuilder }) {
  const { draft, set, link } = builder
  const { copied, copy } = useClipboard()
  const toggleCurrency = (code: string) => set({ currencies: draft.currencies.includes(code) ? draft.currencies.filter(item => item !== code) : [...draft.currencies, code] })
  const priceBox = (label: string, value: number, onChange: (next: number) => void, currencySelect: boolean) => <label className="block min-w-0">
    <span className={labelClass}>{label}</span>
    <span className="flex h-11 overflow-hidden rounded-xl border border-border bg-[#FAFAFA] focus-within:border-secondary focus-within:ring-2 focus-within:ring-secondary/10">
      {currencySelect
        ? <select aria-label={`${label} currency`} value={draft.currency} onChange={event => set({ currency: event.target.value, currencies: draft.currencies.includes(event.target.value) ? draft.currencies : [...draft.currencies, event.target.value] })} className="border-r border-border bg-[#F3F3F3] px-3 text-xs font-extrabold outline-none">{CURRENCIES.map(code => <option key={code}>{code}</option>)}</select>
        : <span className="grid place-items-center border-r border-border bg-[#F3F3F3] px-3 text-xs font-extrabold">{draft.currency}</span>}
      <input type="number" min={0} inputMode="decimal" value={value || ''} onChange={event => onChange(Math.max(Number(event.target.value) || 0, 0))} className="min-w-0 flex-1 bg-transparent px-3 text-xs font-bold outline-none"/>
    </span>
  </label>

  return <>
    <StepHeading step={2} title="Set your price and payment options" text="Local buyers and international customers can pay in familiar currencies."/>
    <div className="grid gap-4 sm:grid-cols-2">
      {priceBox('Primary price', draft.price, price => set({ price }), true)}
      {priceBox('Compare-at price', draft.compareAt, compareAt => set({ compareAt }), false)}
    </div>
    {draft.compareAt > 0 && draft.compareAt <= draft.price && <p className="mt-2 text-[10px] font-semibold text-[#9A5B00]">The compare-at price should be higher than the price, or buyers won’t see a saving.</p>}

    <div className="mt-6 rounded-2xl border border-border bg-white p-5">
      <h3 className="text-sm font-extrabold">Accepted currencies</h3>
      <p className="mt-1 text-[10px] text-muted-foreground">Customers see the best available payment option for their location.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {CURRENCIES.map(code => { const on = draft.currencies.includes(code); const locked = code === draft.currency
          return <label key={code} className={cn('inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-extrabold', on ? 'border-primary bg-primary text-white' : 'border-border bg-white text-muted-foreground', locked && 'cursor-default')}>
            <input type="checkbox" checked={on} disabled={locked} onChange={() => toggleCurrency(code)} className="sr-only"/>
            {on && <Check size={13}/>}{code}
          </label> })}
      </div>
    </div>

    <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-white p-5">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent text-brand"><Link2 size={17}/></span>
      <div className="min-w-0 flex-1"><small className="text-[10px] text-muted-foreground">Your unique sellable link</small><b className="block truncate text-xs">{link}</b></div>
      <KitButton variant="secondary" onClick={() => copy(`https://${link}`)}>{copied ? <><Check size={13}/>Copied</> : <><Copy size={13}/>Copy link</>}</KitButton>
    </div>

    <div className="mt-4 grid gap-3 rounded-2xl bg-[#F8F8F7] p-5 sm:grid-cols-2">
      <div className="flex items-baseline justify-between gap-3 rounded-xl bg-white p-4"><span className="text-[11px] text-muted-foreground">MyCliq fee · Nigerian sale</span><strong className="text-lg">{AFFILIATE_STATS.platformFee}%</strong></div>
      <div className="flex items-baseline justify-between gap-3 rounded-xl bg-white p-4"><span className="text-[11px] text-muted-foreground">International payment fee</span><strong className="text-lg">{AFFILIATE_STATS.internationalFee}%</strong></div>
      <p className="text-[10px] text-muted-foreground sm:col-span-2">Fees are calculated automatically and shown before you publish.</p>
    </div>
  </>
}

// ─── Step 3: storefront design ────────────────────────────────────────────

const TEMPLATES: { id: StoreTemplate; name: string; note: string; line: string }[] = [
  { id: 'editorial', name: 'Editorial Story', note: 'Warm, calm, and story-led', line: 'A thoughtful guide for creators' },
  { id: 'bold', name: 'Bold Launch', note: 'Energetic, visual, and conversion-led', line: 'Make your work impossible to ignore' },
]

export function DesignStep({ builder }: { builder: ProductBuilder }) {
  const { kind, draft, set, link, author, openPreview } = builder
  const custom = !ACCENTS.some(accent => accent.hex.toLowerCase() === draft.accent.toLowerCase())
  return <>
    <StepHeading step={3} title="Choose a storefront that feels like you" text="Pick a template, set your color, and preview every detail before publishing."/>
    <div className="grid gap-3 sm:grid-cols-2">
      {TEMPLATES.map(template => { const selected = draft.template === template.id
        return <button key={template.id} type="button" aria-pressed={selected} onClick={() => set({ template: template.id })} className={cn('overflow-hidden rounded-2xl border-2 bg-white text-left transition-colors', selected ? 'border-secondary' : 'border-border hover:border-[#D7D8DA]')}>
          <div className={cn('relative flex h-36 items-end gap-3 overflow-hidden p-4', template.id === 'editorial' ? 'bg-[#F6EFE4] text-[#2B2118]' : 'bg-[#141414] text-white')}>
            <b className={cn('max-w-[60%] leading-tight', template.id === 'editorial' ? 'font-serif text-base' : 'text-lg font-black uppercase')}>{template.line}</b>
            <img src={draft.images[0]} alt="" className="absolute -right-2 top-4 h-32 w-24 rotate-[-6deg] rounded object-cover shadow-xl"/>
          </div>
          <div className="flex items-center justify-between gap-3 p-4">
            <span><b className="block text-xs">{template.name}</b><small className="text-[10px] text-muted-foreground">{template.note}</small></span>
            <span className={cn('grid h-6 w-6 place-items-center rounded-full border', selected ? 'border-secondary bg-secondary text-white' : 'border-border')}>{selected && <Check size={13}/>}</span>
          </div>
        </button> })}
    </div>

    <div className="mt-6 flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-white p-5">
      <div className="mr-auto"><h3 className="text-sm font-extrabold">Brand color</h3><p className="mt-1 text-[10px] text-muted-foreground">Used for buttons, highlights, and page accents.</p></div>
      <div className="flex flex-wrap items-center gap-2">
        {ACCENTS.map(accent => { const active = draft.accent.toLowerCase() === accent.hex.toLowerCase()
          return <button key={accent.id} type="button" aria-label={`Use ${accent.label}`} aria-pressed={active} onClick={() => set({ accent: accent.hex })} className={cn('grid h-9 w-9 place-items-center rounded-full text-white ring-offset-2', active && 'ring-2 ring-primary')} style={{ backgroundColor: accent.hex }}>{active && <Check size={14}/>}</button> })}
        <label className={cn('inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-border pl-1 pr-3 text-[10px] font-extrabold', custom && 'ring-2 ring-primary ring-offset-2')}>
          <input type="color" aria-label="Custom colour" value={draft.accent} onChange={event => set({ accent: event.target.value })} className="h-7 w-7 cursor-pointer rounded-full border-0 bg-transparent p-0"/>Custom
        </label>
      </div>
    </div>

    <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-white">
      <div className="flex items-center gap-1.5 border-b border-border bg-[#F3F3F3] px-4 py-2.5">
        <i className="h-2.5 w-2.5 rounded-full bg-[#FF5F57]"/><i className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E]"/><i className="h-2.5 w-2.5 rounded-full bg-[#28C840]"/>
        <span className="ml-3 truncate rounded-md bg-white px-3 py-1 text-[10px] text-muted-foreground">{link}</span>
      </div>
      <div className={cn('grid gap-5 p-6 sm:grid-cols-[minmax(0,1fr)_140px]', draft.template === 'editorial' ? 'bg-[#FBF6EE] text-[#2B2118]' : 'bg-[#141414] text-white')}>
        <div className="min-w-0">
          <small className="text-[9px] font-extrabold uppercase tracking-[.16em] opacity-70">{author.name} studio</small>
          <h3 className={cn('mt-2 leading-tight', draft.template === 'editorial' ? 'font-serif text-2xl' : 'text-2xl font-black uppercase')}>{draft.title || 'Untitled product'}</h3>
          <div className="rich-copy mt-3 line-clamp-4 text-[11px] leading-5 opacity-80" dangerouslySetInnerHTML={{ __html: safeHtml(draft.about) }}/>
          <span className="mt-4 inline-flex rounded-lg px-4 py-2.5 text-[11px] font-extrabold text-white" style={{ backgroundColor: draft.accent }}>Get the {kind === 'ebook' ? 'e-book' : 'course'} · {formatMoney(draft.price, draft.currency)}</span>
        </div>
        <img src={draft.images[0]} alt="" className="hidden h-44 w-full rounded-lg object-cover shadow-xl sm:block"/>
      </div>
      <div className="flex justify-end border-t border-border p-4"><KitButton onClick={openPreview}><Globe size={13}/>Open full preview</KitButton></div>
    </div>
  </>
}

// ─── Step 4: testimonials ─────────────────────────────────────────────────

export function ReviewsStep({ builder }: { builder: ProductBuilder }) {
  const { draft, set } = builder
  const setStatus = (id: string, status: ProductDraft['reviews'][number]['status']) => set({ reviews: draft.reviews.map(review => (review.id === id ? { ...review, status } : review)) })
  return <>
    <StepHeading step={4} title="Curate your testimonials" text="Review customer comments before they appear on this product’s storefront."/>
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-white p-5">
      <div><h3 className="text-sm font-extrabold">Collect customer comments</h3><p className="mt-1 text-[10px] text-muted-foreground">Ask verified buyers for a rating and short testimonial after purchase.</p></div>
      <button type="button" role="switch" aria-checked={draft.collectReviews} aria-label="Collect customer comments" onClick={() => set({ collectReviews: !draft.collectReviews })} className={cn('relative h-6 w-11 shrink-0 rounded-full transition-colors', draft.collectReviews ? 'bg-secondary' : 'bg-[#D7D8DA]')}>
        <i className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left]', draft.collectReviews ? 'left-[22px]' : 'left-0.5')}/>
      </button>
    </div>
    <div className="mt-4 grid gap-3">
      {draft.reviews.map(review => <article key={review.id} className={cn('flex flex-wrap items-start gap-3 rounded-2xl border border-border bg-white p-4 sm:flex-nowrap', review.status === 'hidden' && 'opacity-60')}>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#FFF1E0] text-[11px] font-extrabold text-[#C25E00]">{review.initials}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><b className="text-xs">{review.name}</b><span className="inline-flex items-center gap-0.5 text-[#F5A623]">{Array.from({ length: 5 }, (_, index) => <Star key={index} size={11} fill="currentColor"/>)}<small className="ml-1 text-[10px] text-muted-foreground">{review.rating.toFixed(1)}</small></span></div>
          <p className="mt-1.5 text-xs leading-5">“{review.text}”</p>
          <small className="text-[10px] text-muted-foreground">Verified purchase · 2 days ago</small>
        </div>
        {review.status === 'approved'
          ? <div className="flex items-center gap-2"><Pill>Approved</Pill><button type="button" onClick={() => setStatus(review.id, 'hidden')} className="text-[10px] font-extrabold text-muted-foreground hover:text-foreground">Hide</button></div>
          : review.status === 'hidden'
            ? <div className="flex items-center gap-2"><Pill tone="amber">Hidden</Pill><button type="button" onClick={() => setStatus(review.id, 'approved')} className="text-[10px] font-extrabold text-brand hover:underline">Approve</button></div>
            : <div className="flex items-center gap-2"><KitButton variant="secondary" onClick={() => setStatus(review.id, 'approved')} className="px-3 py-2">Approve</KitButton><button type="button" onClick={() => setStatus(review.id, 'hidden')} className="px-2 text-[10px] font-extrabold text-muted-foreground hover:text-foreground">Hide</button></div>}
      </article>)}
    </div>
  </>
}

