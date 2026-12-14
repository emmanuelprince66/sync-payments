import { ArrowLeft, ArrowRight, BookOpen, Check, Globe, Loader2, Play, Sparkles } from 'lucide-react'
import { Navigate, useParams } from 'react-router'
import { KitEmpty } from '@/components/ui/KitExtras'
import { KitButton } from '@/components/ui/PaymentKit'
import { cn } from '@/lib/cn'
import { paths } from '@/routes/paths'
import { ContentStep, DesignStep, PricingStep, ReviewsStep } from './components/BuilderSteps'
import { isBuilderKind } from './draftStore'
import { BUILDER_STEPS, useProductBuilder, type ProductBuilder } from './hooks/useProductBuilder'

/** E-book or course builder from the creator design: Content, Pricing & link, Storefront, Testimonials. */
export default function ProductBuilderPage() {
  const { kind } = useParams()
  if (!isBuilderKind(kind)) return <Navigate to={paths.creatorProducts} replace/>
  return <Builder key={kind} builder={kind}/>
}

function Builder({ builder: kind }: { builder: 'ebook' | 'course' }) {
  const builder = useProductBuilder(kind)
  const ebook = kind === 'ebook'
  return <div className="mx-auto w-full max-w-[1180px] px-4 pb-10 pt-4 sm:px-6 lg:px-8">
    <header className="sticky top-[76px] z-10 -mx-4 mb-6 flex flex-wrap items-center gap-3 border-b border-border bg-[#F7F7F7]/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
      <button type="button" onClick={builder.close} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-extrabold text-muted-foreground hover:bg-white hover:text-foreground"><ArrowLeft size={14}/>Back to products</button>
      <div className="min-w-0 flex-1 border-l border-border pl-3">
        <span className="block text-[9px] font-extrabold uppercase tracking-[.14em] text-muted-foreground">{ebook ? 'E-book builder' : 'Course builder'}</span>
        <b className="block truncate text-sm">{builder.draft.title || 'Untitled product'}</b>
      </div>
      {builder.draft.status === 'PUBLISHED'
        ? <span className="hidden rounded-full bg-[#E8F7EF] px-2.5 py-1 text-[9px] font-extrabold text-[#187A42] sm:inline-block">Published</span>
        : <span className="hidden rounded-full bg-[#FFF3DF] px-2.5 py-1 text-[9px] font-extrabold text-[#9A5B00] sm:inline-block">Draft</span>}
      <KitButton variant="secondary" onClick={builder.openPreview} disabled={builder.loading}><Globe size={13}/>Preview</KitButton>
      <KitButton onClick={() => void builder.publish()} loading={builder.publishing} disabled={builder.loading || builder.saving}>{builder.draft.status === 'PUBLISHED' ? 'Save changes' : 'Publish'} <ArrowRight size={13}/></KitButton>
    </header>

    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <StepsAside builder={builder}/>
      <main className="min-w-0 rounded-2xl border border-border bg-white p-5 sm:p-8">
        {builder.loadError
          ? <KitEmpty title="We couldn’t open this product" note={builder.loadError} action={<KitButton onClick={builder.close}>Back to products</KitButton>}/>
          : builder.loading
            ? <div className="grid min-h-[320px] place-items-center text-muted-foreground"><Loader2 size={22} className="animate-spin"/></div>
            : <>
              {builder.step === 'content' && <ContentStep builder={builder}/>}
              {builder.step === 'pricing' && <PricingStep builder={builder}/>}
              {builder.step === 'design' && <DesignStep builder={builder}/>}
              {builder.step === 'reviews' && <ReviewsStep builder={builder}/>}
              <footer className="mt-8 flex justify-between gap-3 border-t border-border pt-5">
                <KitButton variant="secondary" disabled={builder.stepIndex === 0 || builder.saving} onClick={builder.back}>Back</KitButton>
                <KitButton onClick={() => void builder.next()} loading={builder.saving && !builder.publishing}>{builder.isLast ? <>{builder.live ? 'Save and preview' : 'Preview storefront'} <Globe size={13}/></> : <>Save and continue <ArrowRight size={13}/></>}</KitButton>
              </footer>
            </>}
      </main>
    </div>
  </div>
}

function StepsAside({ builder }: { builder: ProductBuilder }) {
  const ebook = builder.kind === 'ebook'
  return <aside className="min-w-0 lg:sticky lg:top-[164px] lg:self-start">
    <div className="hidden rounded-2xl border border-border bg-white p-5 lg:block">
      <span className={cn('grid h-11 w-11 place-items-center rounded-xl', ebook ? 'bg-[#FFF1E0] text-[#C25E00]' : 'bg-[#E8F2FF] text-[#1367D8]')}>{ebook ? <BookOpen size={20}/> : <Play size={20}/>}</span>
      <h2 className="mt-4 text-lg font-medium leading-snug">{ebook ? 'Create your e-book' : 'Build your course'}</h2>
      <p className="mt-1.5 text-[11px] leading-5 text-muted-foreground">{ebook ? 'Add the story, price, and personality that make it yours.' : 'Organize lessons and connect videos hosted on your preferred platform.'}</p>
    </div>
    <nav aria-label="Builder steps" className="no-scrollbar flex gap-2 overflow-x-auto lg:mt-4 lg:flex-col lg:gap-1 lg:overflow-visible">
      {BUILDER_STEPS.map((item, index) => { const active = builder.step === item.id; const done = index < builder.stepIndex
        return <button key={item.id} type="button" aria-current={active ? 'step' : undefined} onClick={() => builder.goTo(item.id)} className={cn('flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-extrabold transition-colors', active ? 'bg-primary text-white' : 'bg-white text-muted-foreground hover:text-foreground lg:bg-transparent lg:hover:bg-white')}>
          <i className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10px] not-italic', active ? 'bg-white/15' : done ? 'bg-[#E8F7EF] text-[#187A42]' : 'bg-[#F3F3F3]')}>{done ? <Check size={12}/> : index + 1}</i>
          <span className="whitespace-nowrap">{item.label}</span>
        </button> })}
    </nav>
    <div className="mt-4 hidden rounded-2xl bg-[#FFFAF4] p-5 lg:block">
      <Sparkles size={17} className="text-secondary"/>
      <b className="mt-2 block text-xs">Creator tip</b>
      <p className="mt-1 text-[10px] leading-5 text-muted-foreground">Specific outcomes make stronger product pages than long feature lists.</p>
    </div>
  </aside>
}
