import { BookOpen, Play } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import type { ProductKind } from '../data'

/**
 * Placeholder artwork until products carry their own covers: an e-book cover, a course tile and a playbook tile,
 * drawn in CSS so they read like the design without image files.
 */
export function ProductArt({ kind, title, size = 'card', className }: { kind: ProductKind; title: string; size?: 'thumb' | 'card' | 'banner'; className?: string }) {
  if (kind === 'ebook') {
    const cover = <div className={cn('relative flex flex-col overflow-hidden rounded-[3px] bg-[#F4EBDD] shadow-[6px_8px_18px_rgba(0,0,0,.25)]', size === 'thumb' ? 'h-[52px] w-[38px] p-1' : 'h-[132px] w-[92px] rotate-[-4deg] p-2')}>
      <span className={cn('font-extrabold leading-[0.95] text-[#1E1E1E]', size === 'thumb' ? 'text-[6px]' : 'text-[13px]')}>{title}</span>
      <span aria-hidden="true" className={cn('absolute rounded-full bg-[#E9832E]', size === 'thumb' ? '-bottom-1 right-0 h-5 w-5' : 'bottom-6 right-2 h-12 w-12')}/>
      <span aria-hidden="true" className={cn('absolute bottom-0 left-0 right-0 bg-[linear-gradient(160deg,#C4552B_0%,#1F2A44_70%)]', size === 'thumb' ? 'h-4' : 'h-9')} style={{ clipPath: 'polygon(0 40%, 35% 0, 70% 45%, 100% 15%, 100% 100%, 0 100%)' }}/>
    </div>
    if (size === 'thumb') return <div className={cn('grid h-[52px] w-[38px] shrink-0 place-items-center', className)}>{cover}</div>
    return <div className={cn('grid place-items-center bg-[#EFE8DC]', size === 'banner' ? 'h-[140px]' : 'h-[176px]', className)}>{cover}</div>
  }
  const course = kind === 'course'
  const tone = course ? 'bg-[linear-gradient(135deg,#1F5FC7_0%,#0E2C66_100%)]' : 'bg-[linear-gradient(135deg,#D9731A_0%,#6B3410_100%)]'
  if (size === 'thumb') return <div className={cn('grid h-[52px] w-[38px] shrink-0 place-items-center rounded-md text-white', tone, className)}>{course ? <Play size={16} fill="currentColor"/> : <BookOpen size={16}/>}</div>
  return <div className={cn('relative grid place-items-center overflow-hidden text-white', tone, size === 'banner' ? 'h-[140px]' : 'h-[176px]', className)}>
    {course && size === 'card' && <span aria-hidden="true" className="absolute left-4 top-2 text-[56px] font-black text-white/15">07</span>}
    <span className="grid place-items-center gap-2">
      <span className={cn('grid h-11 w-11 place-items-center rounded-full', course ? 'bg-white/15' : '')}>{course ? <Play size={18} fill="currentColor"/> : <BookOpen size={20}/>}</span>
      {size === 'banner' && <span className="text-[9px] font-extrabold uppercase tracking-[.16em]">{course ? '07 Day course' : 'Playbook'}</span>}
    </span>
    {course && size === 'card' && <span className="absolute bottom-3 right-4 text-[9px] font-extrabold uppercase tracking-[.16em]">Day course</span>}
  </div>
}

/** The design's dark banner: an eyebrow chip, a big line, a sentence, buttons, and art on the right. */
export function CreatorHero({ chip, title, text, actions, art }: { chip: string; title: string; text: string; actions: ReactNode; art?: ReactNode }) {
  return <section className="hero-gradient relative overflow-hidden rounded-2xl p-6 text-white sm:p-8">
    <div className="relative z-10 max-w-[560px]">
      <span className="inline-block rounded-full bg-[#FFE9C7] px-2.5 py-1 text-[9px] font-extrabold text-[#8F5F00]">{chip}</span>
      <h2 className="mt-4 text-[26px] font-medium leading-tight tracking-[-0.02em] sm:text-[34px]">{title}</h2>
      <p className="mt-3 text-xs leading-5 text-white/70">{text}</p>
      <div className="mt-6 flex flex-wrap gap-2">{actions}</div>
    </div>
    {art && <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 hidden w-[44%] lg:block">{art}</div>}
  </section>
}

export const heroPrimary = 'inline-flex items-center gap-2 rounded-lg bg-[#1E1E1E] px-4 py-2.5 text-xs font-extrabold text-white ring-1 ring-white/10 hover:bg-black'
export const heroSecondary = 'inline-flex items-center gap-2 rounded-lg border border-white/25 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-white/10'
