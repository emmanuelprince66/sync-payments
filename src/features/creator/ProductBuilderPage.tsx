import { AlertCircle, ArrowLeft, ArrowRight, BookOpen, Check, Globe, Loader2, Play, Sparkles } from 'lucide-react'
import { Navigate, useParams } from 'react-router'
import { KitEmpty } from '@/components/ui/KitExtras'
import { KitButton } from '@/components/ui/PaymentKit'
import { cn } from '@/lib/cn'
import { paths } from '@/routes/paths'
import { ContentStep, DesignStep, PricingStep, ReviewsStep } from './components/BuilderSteps'
import { isBuilderKind } from './draftStore'
import { BUILDER_STEPS, BUILDER_TOP, useProductBuilder, type ProductBuilder } from './hooks/useProductBuilder'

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
    <header className="sticky top-[76px] z-10 -mx-4 mb-4 flex items-center gap-2 border-b sm:mb-6 sm:gap-3 border-border bg-[#F7F7F7]/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
      <button type="button" aria-label="Back to products" onClick={builder.close} className="-ml-2 inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-2 text-[11px] font-extrabold text-muted-foreground hover:bg-white hover:text-foreground sm:ml-0 sm:h-auto sm:py-1.5"><ArrowLeft size={16}/><span className="hidden sm:inline">Back to products</span></button>
      <div className="min-w-0 flex-1 sm:border-l sm:border-border sm:pl-3">
        <span className="block truncate text-[9px] font-extrabold uppercase tracking-[.1em] text-muted-foreground sm:tracking-[.14em]">{ebook ? 'E-book' : 'Course'}<span className="hidden sm:inline"> builder</span><span className="sm:hidden"> · {builder.draft.status === 'PUBLISHED' ? 'Published' : 'Draft'}</span></span>
        <b className="block truncate text-sm">{builder.draft.title || 'Untitled product'}</b>
      </div>
      {builder.draft.status === 'PUBLISHED'
        ? <span className="hidden rounded-full bg-[#E8F7EF] px-2.5 py-1 text-[9px] font-extrabold text-[#187A42] sm:inline-block">Published</span>
        : <span className="hidden rounded-full bg-[#FFF3DF] px-2.5 py-1 text-[9px] font-extrabold text-[#9A5B00] sm:inline-block">Draft</span>}
      <KitButton variant="secondary" aria-label="Preview" onClick={builder.openPreview} disabled={builder.loading} className="h-10 w-10 shrink-0 !px-0 sm:h-auto sm:w-auto sm:!px-4"><Globe size={15}/><span className="hidden sm:inline">Preview</span></KitButton>
      <KitButton onClick={() => void builder.publish()} loading={builder.publishing} disabled={builder.loading || builder.saving} className="h-10 shrink-0 sm:h-auto">{builder.draft.status === 'PUBLISHED' ? <>Save<span className="-ml-1 hidden sm:inline">changes</span></> : 'Publish'}<ArrowRight size={13} className="hidden sm:block"/></KitButton>
    </header>

    <div id={BUILDER_TOP} className="grid scroll-mt-[150px] grid-cols-[minmax(0,1fr)] gap-4 sm:gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <StepsAside builder={builder}/>
      <main className="min-w-0 rounded-2xl border border-border bg-white p-4 sm:p-8">
        {builder.loadError
          ? <KitEmpty title="We couldn’t open this product" note={builder.loadError} action={<KitButton onClick={builder.close}>Back to products</KitButton>}/>
          : builder.loading
            ? <div className="grid min-h-[320px] place-items-center text-muted-foreground"><Loader2 size={22} className="animate-spin"/></div>
            : <>
              <ProblemList builder={builder}/>
              {builder.step === 'content' && <ContentStep builder={builder}/>}
              {builder.step === 'pricing' && <PricingStep builder={builder}/>}
              {builder.step === 'design' && <DesignStep builder={builder}/>}
              {builder.step === 'reviews' && <ReviewsStep builder={builder}/>}
              <footer className="mt-8 flex justify-between gap-3 border-t border-border pt-5 [&>button]:min-h-11 max-sm:[&>button:last-child]:flex-1">
                <KitButton variant="secondary" disabled={builder.stepIndex === 0 || builder.saving} onClick={builder.back}>Back</KitButton>
                <KitButton onClick={() => void builder.next()} loading={builder.saving && !builder.publishing}>{builder.isLast ? <>{builder.live ? 'Save and preview' : 'Preview storefront'} <Globe size={13}/></> : <>Save and continue <ArrowRight size={13}/></>}</KitButton>
              </footer>
            </>}
      </main>
    </div>
  </div>
}

/** What stopped the last save or publish, in plain words, each with a way to the step it is on. */
function ProblemList({ builder }: { builder: ProductBuilder }) {
  if (!builder.problems.length) return null
  return <div role="alert" className="mb-6 rounded-2xl border border-[#F5C6C8] bg-[#FFF5F5] p-4">
    <p className="flex items-center gap-2 text-sm font-extrabold text-[#A1262C]"><AlertCircle size={16} className="shrink-0"/>{builder.problems.some(item => item.field) ? (builder.problems.length > 1 ? 'Fix these to continue' : 'Fix this to continue') : 'That didn’t work'}</p>
    <ul className="mt-2 grid gap-1">
      {builder.problems.map((item, index) => { const step = item.step; return <li key={`${item.field}-${index}`} className="flex items-center justify-between gap-3 py-1 text-xs font-semibold leading-5 text-foreground">
        <span className="min-w-0 break-words">{item.text}</span>
        {step && step !== builder.step && <button type="button" onClick={() => builder.goTo(step)} className="shrink-0 rounded-lg border border-border bg-white px-3 py-1.5 text-[11px] font-extrabold">Go to {BUILDER_STEPS.find(entry => entry.id === step)?.label}</button>}
      </li> })}
    </ul>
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
