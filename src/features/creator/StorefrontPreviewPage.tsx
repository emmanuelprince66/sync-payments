import { ArrowRight, Check, FileText, Play, ShieldCheck, Sparkles, Star, X } from 'lucide-react'
import { useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Logo } from '@/components/ui/Logo'
import { Modal, ModalTitle } from '@/components/ui/Modal'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { safeHtml } from '@/lib/safeHtml'
import { creatorBuilderPath, paths } from '@/routes/paths'
import { isBuilderKind, useCreatorDrafts, type BuilderKind } from './draftStore'
import { receivePreview } from './previewTab'

const GALLERY_CAPTIONS = ['Front cover', 'Book in context', 'Inside the guide']

/**
 * The product's sales page as buyers will see it, built from the builder's draft. A preview only:
 * buying, comments and the free-chapter sign-up show what will happen but send nothing yet.
 */
export default function StorefrontPreviewPage() {
  const { kind } = useParams()
  if (!isBuilderKind(kind)) return <Navigate to={paths.creatorProducts} replace/>
  return <Received kind={kind}/>
}

/** Opened in its own tab: load the draft the builder handed over before drawing anything. */
function Received({ kind }: { kind: BuilderKind }) {
  useState(() => receivePreview(kind))
  return <Storefront kind={kind}/>
}

function Storefront({ kind }: { kind: BuilderKind }) {
  const navigate = useNavigate()
  const draft = useCreatorDrafts(state => state.drafts[kind])
  const other = useCreatorDrafts(state => state.drafts[kind === 'ebook' ? 'course' : 'ebook'])
  const author = useCreatorDrafts(state => state.author)
  const [interestOpen, setInterestOpen] = useState(false)
  const [joined, setJoined] = useState(false)
  const [commentSent, setCommentSent] = useState(false)

  const ebook = kind === 'ebook'
  const bold = draft.template === 'bold'
  const firstName = author.name.split(' ')[0] || 'the author'
  const approved = draft.reviews.filter(review => review.status === 'approved')
  const price = formatMoney(draft.price, draft.currency)
  const accentStyle = { '--accent': draft.accent } as CSSProperties
  // In its own tab, go back to the builder tab; opened directly, go to the builder here.
  const keepEditing = () => {
    if (window.opener && !window.opener.closed) { window.opener.focus(); window.close() } else navigate(creatorBuilderPath(kind))
  }
  const buy = () => toast.info('This is a preview', { description: 'Buyers will pay here once the product is published.' })
  const join = (event: FormEvent) => { event.preventDefault(); setJoined(true) }
  const eyebrow = 'text-[10px] font-extrabold uppercase tracking-[.18em] text-[var(--accent)]'
  const heading = bold ? 'font-black uppercase tracking-[-0.02em]' : 'font-serif font-medium tracking-[-0.01em]'
  const surface = bold ? 'bg-[#141414] text-white' : 'bg-[#FBF6EE] text-[#2B2118]'
  const muted = bold ? 'text-white/65' : 'text-[#2B2118]/70'
  const card = bold ? 'border-white/10 bg-white/5' : 'border-[#E9DDCB] bg-white'

  return <div style={accentStyle} className={cn('min-h-dvh', surface)}>
    <div className="sticky top-0 z-30 flex items-center justify-center gap-2 bg-[var(--accent)] px-4 py-2 text-center text-[11px] font-extrabold text-white">
      {draft.status === 'PUBLISHED' ? 'Preview · this is how buyers see your page' : 'Draft preview · buyers can’t see this yet. Click Publish in the builder to make it live.'}
      <button type="button" onClick={keepEditing} className="ml-2 rounded-md bg-white/20 px-2 py-0.5 hover:bg-white/30">Back to editing</button>
    </div>

    <nav className={cn('mx-auto flex max-w-[1120px] items-center gap-4 px-5 py-5', bold ? '' : 'border-b border-[#E9DDCB]')}>
      <Logo inverse={bold}/>
      <div className={cn('mx-auto hidden gap-6 text-[11px] font-extrabold md:flex', muted)}>
        <a href="#about" className="hover:text-[var(--accent)]">About the {ebook ? 'book' : 'course'}</a>
        <a href="#learn" className="hover:text-[var(--accent)]">What you’ll learn</a>
        {approved.length > 0 && <a href="#reviews" className="hover:text-[var(--accent)]">Reviews</a>}
      </div>
    </nav>

    <main>
      <section id="about" className="mx-auto grid max-w-[1120px] items-center gap-10 px-5 py-12 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:py-20">
        <div className="min-w-0">
          <span className={eyebrow}>{ebook ? (bold ? 'The creative brand playbook' : 'A field guide for thoughtful creators') : (bold ? 'The 7-day sprint' : 'A course for thoughtful creators')}</span>
          <h1 className={cn('mt-4 text-4xl leading-[1.05] sm:text-5xl', heading)}>{draft.promise || draft.title}</h1>
          <div className={cn('rich-copy mt-5 text-sm leading-7', muted)} dangerouslySetInnerHTML={{ __html: safeHtml(draft.about) }}/>
          <div className="mt-6 flex items-center gap-3">
            <AuthorPhoto src={author.image} name={author.name} className="h-11 w-11 rounded-full text-sm"/>
            <div><b className="block text-xs">{ebook ? 'Written' : 'Taught'} by {author.name}</b><small className={cn('text-[10px]', muted)}>{author.role}</small></div>
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <button type="button" onClick={buy} className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-3.5 text-xs font-extrabold text-white shadow-lg hover:brightness-110">
              Get the {ebook ? 'e-book' : 'course'} · {price}<ArrowRight size={14}/>
            </button>
            {draft.compareAt > draft.price && <span className={cn('text-xs line-through', muted)}>{formatMoney(draft.compareAt, draft.currency)}</span>}
            <span className={cn('inline-flex items-center gap-1.5 text-[10px]', muted)}><ShieldCheck size={14}/>Secure payment by MyCliq Pay</span>
          </div>
        </div>
        <div className="relative mx-auto h-[340px] w-full max-w-[380px] sm:h-[420px]">
          <div aria-hidden="true" className="absolute inset-8 rounded-full bg-[var(--accent)] opacity-20 blur-3xl"/>
          <img src={draft.images[0]} alt={`${draft.title} cover`} className="absolute left-[12%] top-0 h-[88%] w-[62%] rotate-[-5deg] rounded-md object-cover shadow-2xl"/>
          {draft.images[1] && <img src={draft.images[1]} alt="" className="absolute bottom-0 right-[4%] h-[62%] w-[44%] rotate-[6deg] rounded-md object-cover shadow-2xl"/>}
          <span className={cn('absolute left-0 top-[18%] rounded-full px-3 py-1.5 text-[10px] font-extrabold shadow-lg', bold ? 'bg-white text-[#141414]' : 'bg-white')}>{ebook ? 'Practical prompts inside' : `${draft.modules.length} focused lessons`}</span>
          <span className="absolute bottom-[10%] left-[4%] rounded-full bg-[var(--accent)] px-3 py-1.5 text-[10px] font-extrabold text-white shadow-lg">{ebook ? 'Instant download' : 'Watch at your pace'}</span>
        </div>
      </section>

      {ebook && draft.images.length > 0 && <section className="mx-auto max-w-[1120px] px-5 py-12">
        <span className={eyebrow}>{bold ? 'See what’s inside' : 'A closer look'}</span>
        <h2 className={cn('mt-3 max-w-[560px] text-3xl leading-tight', heading)}>{bold ? 'A playbook built for action.' : 'Made to be read, marked, and returned to.'}</h2>
        <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-3">
          {draft.images.map((image, index) => <figure key={index} className={cn('overflow-hidden rounded-2xl border', card)}>
            <img src={image} alt={`${draft.title} view ${index + 1}`} className={cn('h-72 w-full object-contain p-4', bold ? 'bg-white/5' : 'bg-[#F4EADB]')}/>
            <figcaption className={cn('px-4 py-3 text-[11px] font-extrabold', muted)}>{GALLERY_CAPTIONS[index] ?? `View ${index + 1}`}</figcaption>
          </figure>)}
        </div>
      </section>}

      {approved[0] && <section className={cn('border-y', bold ? 'border-white/10' : 'border-[#E9DDCB]')}>
        <div className="mx-auto grid max-w-[1120px] items-center gap-6 px-5 py-10 sm:grid-cols-[auto_auto_minmax(0,1fr)] sm:gap-12">
          <div><strong className={cn('block text-3xl', heading)}>{approved.length}</strong><span className={cn('text-[10px]', muted)}>approved reviews</span></div>
          <div><strong className={cn('block text-3xl', heading)}>{(approved.reduce((sum, review) => sum + review.rating, 0) / approved.length).toFixed(1)}/5</strong><span className={cn('text-[10px]', muted)}>reader rating</span></div>
          <blockquote className={cn('text-lg leading-snug', heading)}>“{approved[0].text}”<cite className={cn('mt-2 block font-sans text-[11px] normal-case not-italic', muted)}>— {approved[0].name}</cite></blockquote>
        </div>
      </section>}

      <section id="learn" className="mx-auto max-w-[1120px] px-5 py-14">
        <span className={eyebrow}>{ebook ? 'Inside the book' : 'Inside the course'}</span>
        <h2 className={cn('mt-3 text-3xl leading-tight', heading)}>Clarity you can put to work today.</h2>
        <p className={cn('mt-2 max-w-[520px] text-sm', muted)}>No filler. Just grounded ideas, examples, and prompts to move you forward.</p>
        <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-3">
          {ebook
            ? draft.highlights.filter(item => item.title.trim()).map(item => <LearnCard key={item.title} card={card} muted={muted} title={item.title} detail={item.detail} icon={<span className="text-xl leading-none">•</span>}/>)
            : draft.modules.map((module, index) => <LearnCard key={module.id} card={card} muted={muted} title={module.title} detail={`Lesson ${String(index + 1).padStart(2, '0')}`} icon={<Play size={15} fill="currentColor"/>}/>)}
        </div>
      </section>

      <section className={cn(bold ? 'bg-white/5' : 'bg-[#F4EADB]')}>
        <div className="mx-auto grid max-w-[1120px] items-center gap-8 px-5 py-14 md:grid-cols-[280px_minmax(0,1fr)]">
          <AuthorPhoto src={author.image} name={author.name} className="h-72 w-full rounded-2xl text-6xl shadow-xl md:h-80"/>
          <div>
            <span className={eyebrow}>About the {ebook ? 'author' : 'teacher'}</span>
            <h2 className={cn('mt-3 text-3xl leading-tight', heading)}>{author.name} helps thoughtful creators become unmistakable.</h2>
            <p className={cn('mt-4 text-sm leading-7', muted)}>{author.bio}</p>
          </div>
        </div>
      </section>

      {(approved.length > 0 || draft.collectReviews) && <section id="reviews" className="mx-auto max-w-[1120px] px-5 py-14">
        {approved.length > 0 && <>
          <span className={eyebrow}>Reader notes</span>
          <h2 className={cn('mt-3 text-3xl leading-tight', heading)}>Loved by people building meaningful things.</h2>
          <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-3">
            {approved.map(review => <article key={review.id} className={cn('rounded-2xl border p-5', card)}>
              <span className="flex gap-0.5 text-[var(--accent)]">{Array.from({ length: 5 }, (_, index) => <Star key={index} size={13} fill="currentColor"/>)}</span>
              <p className="mt-3 text-sm leading-6">“{review.text}”</p>
              <div className="mt-4 flex items-center gap-2"><i className="grid h-8 w-8 place-items-center rounded-full bg-[var(--accent)] text-[10px] font-extrabold not-italic text-white">{review.initials}</i><b className="text-xs">{review.name}</b><small className={cn('text-[10px]', muted)}>Verified buyer</small></div>
            </article>)}
          </div>
        </>}
        {draft.collectReviews && <div className={cn('mt-8 rounded-2xl border p-6', card)}>
          {commentSent
            ? <p className="flex items-center gap-3 text-sm"><Check size={18} className="text-[var(--accent)]"/><span><b className="block">Thank you for sharing.</b><span className={muted}>Your comment was sent to {author.name} for approval.</span></span></p>
            : <form onSubmit={event => { event.preventDefault(); setCommentSent(true) }} className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <div className="md:col-span-2"><span className={eyebrow}>Share your experience</span><h3 className={cn('mt-2 text-xl', heading)}>What did this {ebook ? 'book' : 'course'} help you see differently?</h3><p className={cn('mt-1 text-[11px]', muted)}>Your comment will appear after the author approves it.</p></div>
              <input required placeholder="Your name" className={fieldClass(bold)}/>
              <textarea required rows={3} placeholder="Write a thoughtful comment…" className={cn(fieldClass(bold), 'h-auto py-3 md:row-span-2')}/>
              <button type="submit" className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-[var(--accent)] px-5 py-3 text-xs font-extrabold text-white hover:brightness-110">Send for approval <ArrowRight size={13}/></button>
            </form>}
        </div>}
      </section>}

      {other.title && <section className="mx-auto max-w-[1120px] px-5 pb-14">
        <span className={eyebrow}>More from {firstName}</span>
        <h2 className={cn('mt-3 text-3xl leading-tight', heading)}>Keep building your creative practice.</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <RelatedCard card={card} muted={muted} icon={ebook ? <Play size={22} fill="currentColor"/> : <FileText size={22}/>} tag={ebook ? 'Course' : 'E-book'} title={other.title} note={`${ebook ? `${other.modules.length} lessons` : 'Instant download'} · ${formatMoney(other.price, other.currency)}`}/>
          <RelatedCard card={card} muted={muted} icon={<FileText size={22}/>} tag="Workbook" title="The Message Map" note="Printable guide · sample"/>
        </div>
      </section>}

      <section className="bg-[var(--accent)] text-white">
        <div className="mx-auto grid max-w-[1120px] items-center gap-8 px-5 py-14 md:grid-cols-2">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-[.18em] text-white/80">Not ready today?</span>
            <h2 className={cn('mt-3 text-3xl leading-tight', heading)}>Take the first {ebook ? 'chapter' : 'lesson'} with you.</h2>
            <p className="mt-2 text-sm text-white/80">Join {firstName}’s notes and get a free preview plus occasional ideas worth keeping.</p>
          </div>
          {joined
            ? <p className="flex items-center gap-3 rounded-2xl bg-white/15 p-5 text-sm"><Check size={20}/><span><b className="block">You’re on the list.</b>Check your inbox for the free {ebook ? 'chapter' : 'lesson'}.</span></p>
            : <form onSubmit={join} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
              <input type="email" required placeholder="Your best email address" className="h-12 rounded-xl border-0 bg-white px-4 text-xs font-bold text-[#1E1E1E] outline-none"/>
              <button type="submit" className="h-12 rounded-xl bg-[#1E1E1E] px-5 text-xs font-extrabold hover:bg-black">Send me the {ebook ? 'chapter' : 'lesson'}</button>
              <small className="text-[10px] text-white/75 sm:col-span-2">No noise, ever. Unsubscribe anytime.</small>
            </form>}
        </div>
      </section>
    </main>

    <footer className={cn('mx-auto flex max-w-[1120px] flex-wrap items-center gap-4 px-5 py-8 text-[10px]', muted)}>
      <Logo inverse={bold}/>
      <span>© {new Date().getFullYear()} {author.name}</span>
      <span className="sm:ml-auto">Payments and delivery by <b>MyCliq Pay</b></span>
    </footer>

    {!joined && <button type="button" onClick={() => setInterestOpen(true)} className="fixed bottom-5 right-5 z-30 flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-left text-[#1E1E1E] shadow-[0_18px_45px_rgba(0,0,0,.22)] hover:-translate-y-0.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--accent)] text-white"><Sparkles size={16}/></span>
      <span><b className="block text-xs">Curious, but not ready?</b><small className="text-[10px] text-[#6B6B6B]">Get a free {ebook ? 'chapter' : 'lesson'}</small></span>
    </button>}

    <Modal open={interestOpen} onClose={() => setInterestOpen(false)} overlayClassName="bg-black/50 p-4 backdrop-blur-sm" panelClassName="relative w-full max-w-[440px] rounded-[22px] bg-white p-7 text-[#1E1E1E] shadow-2xl">
      <div style={accentStyle}>
        <button type="button" aria-label="Close" onClick={() => setInterestOpen(false)} className="absolute right-4 top-4 rounded-lg p-2 text-[#6B6B6B] hover:bg-[#F3F3F3]"><X size={17}/></button>
        {joined
          ? <div className="text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[var(--accent)] text-white"><Check size={26}/></span>
            <ModalTitle className={cn('mt-4 text-2xl', heading)}>The first {ebook ? 'chapter' : 'lesson'} is yours.</ModalTitle>
            <p className="mt-2 text-xs text-[#6B6B6B]">Check your inbox. {firstName} will also keep you close to future releases.</p>
            <button type="button" onClick={() => setInterestOpen(false)} className="mt-5 w-full rounded-xl bg-[#1E1E1E] py-3 text-xs font-extrabold text-white">Done</button>
          </div>
          : <>
            <span className="inline-block rounded-full bg-[#FFE9C7] px-2.5 py-1 text-[9px] font-extrabold text-[#8F5F00]">A gift for curious {ebook ? 'readers' : 'learners'}</span>
            <ModalTitle className={cn('mt-4 text-2xl leading-tight', heading)}>{ebook ? 'Read the first chapter free.' : 'Watch the first lesson free.'}</ModalTitle>
            <p className="mt-2 text-xs text-[#6B6B6B]">Not ready to buy? Take a preview and join {firstName}’s list.</p>
            <form onSubmit={join} className="mt-5 grid gap-3">
              <label className="text-[10px] font-extrabold">Your name<input required placeholder={`What should ${firstName} call you?`} className={cn(fieldClass(false), 'mt-1.5')}/></label>
              <label className="text-[10px] font-extrabold">Email address<input required type="email" placeholder="you@example.com" className={cn(fieldClass(false), 'mt-1.5')}/></label>
              <button type="submit" className="mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-3 text-xs font-extrabold text-white hover:brightness-110">Send my free {ebook ? 'chapter' : 'lesson'} <ArrowRight size={13}/></button>
            </form>
            <small className="mt-3 flex items-center gap-1.5 text-[10px] text-[#6B6B6B]"><ShieldCheck size={13}/>No spam. Just useful ideas and new releases.</small>
          </>}
      </div>
    </Modal>
  </div>
}

const fieldClass = (bold: boolean) => cn('h-12 w-full rounded-xl border px-4 text-xs font-bold outline-none focus:border-[var(--accent)]', bold ? 'border-white/15 bg-white/5 text-white placeholder:text-white/40' : 'border-[#E9DDCB] bg-[#FFFCF7] text-[#2B2118]')

function LearnCard({ card, muted, title, detail, icon }: { card: string; muted: string; title: string; detail: string; icon: ReactNode }) {
  return <article className={cn('rounded-2xl border p-5', card)}>
    <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--accent)] text-white">{icon}</span>
    <h3 className="mt-4 text-sm font-extrabold">{title}</h3>
    {detail && <p className={cn('mt-1.5 text-xs leading-5', muted)}>{detail}</p>}
  </article>
}

function RelatedCard({ card, muted, icon, tag, title, note }: { card: string; muted: string; icon: ReactNode; tag: string; title: string; note: string }) {
  return <article className={cn('flex items-center gap-4 rounded-2xl border p-4', card)}>
    <span className="grid h-20 w-20 shrink-0 place-items-center rounded-xl bg-[var(--accent)] text-white">{icon}</span>
    <div className="min-w-0"><span className="text-[9px] font-extrabold uppercase tracking-[.14em] text-[var(--accent)]">{tag}</span><h3 className="mt-1 truncate text-sm font-extrabold">{title}</h3><p className={cn('mt-0.5 text-[11px]', muted)}>{note}</p></div>
  </article>
}

/** The author's photo, or their initials when there is none yet or the link doesn't load. */
function AuthorPhoto({ src, name, className }: { src: string; name: string; className: string }) {
  const [failed, setFailed] = useState('')
  const initials = name.split(/\s+/).filter(Boolean).map(part => part[0]).join('').slice(0, 2).toUpperCase() || '?'
  if (!src || failed === src) return <span role="img" aria-label={name} className={cn('grid shrink-0 place-items-center bg-[var(--accent)] font-extrabold text-white', className)}>{initials}</span>
  return <img src={src} alt={name} onError={() => setFailed(src)} className={cn('shrink-0 object-cover', className)}/>
}
