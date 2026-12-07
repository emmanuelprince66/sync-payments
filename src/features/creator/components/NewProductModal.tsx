import { ArrowRight, BookOpen, Play, X } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Modal, ModalTitle } from '@/components/ui/Modal'
import { creatorBuilderPath } from '@/routes/paths'

const FORMATS = [
  { kind: 'ebook', title: 'E-book or digital download', text: 'Upload a cover and PDF, set your price, then publish.', icon: BookOpen, tone: 'bg-[#FFF1E0] text-[#C25E00]' },
  { kind: 'course', title: 'Online course', text: 'Build modules using video links from Drive, Vimeo, or YouTube.', icon: Play, tone: 'bg-[#E8F2FF] text-[#1367D8]' },
] as const

/** "What will you share with the world?": pick a format, then the builder opens. */
export function NewProductModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  return <Modal open={open} onClose={onClose} overlayClassName="bg-primary/40 p-4 backdrop-blur-sm" panelClassName="relative w-full max-w-[620px] rounded-[22px] bg-white p-6 shadow-2xl sm:p-8">
    <button type="button" aria-label="Close" onClick={onClose} className="absolute right-4 top-4 rounded-lg p-2 text-muted-foreground hover:bg-muted"><X size={17}/></button>
    <span className="inline-block rounded-full bg-[#FFE9C7] px-2.5 py-1 text-[9px] font-extrabold text-[#8F5F00]">New product</span>
    <ModalTitle className="mt-4 text-2xl font-medium tracking-[-0.02em]">What will you share with the world?</ModalTitle>
    <p className="mt-2 text-xs text-muted-foreground">Start with a format. You can shape every detail in the next step.</p>
    <div className="mt-6 grid gap-3 sm:grid-cols-2">
      {FORMATS.map(({ kind, title, text, icon: Icon, tone }) => <button key={kind} type="button" onClick={() => { onClose(); navigate(creatorBuilderPath(kind)) }} className="group flex flex-col rounded-2xl border border-border p-5 text-left transition-colors hover:border-secondary hover:bg-[#FFFAF4]">
        <span className={`grid h-12 w-12 place-items-center rounded-xl ${tone}`}><Icon size={22}/></span>
        <span className="mt-4 text-sm font-extrabold">{title}</span>
        <span className="mt-1.5 text-[11px] leading-5 text-muted-foreground">{text}</span>
        <ArrowRight size={16} className="mt-4 text-brand transition-transform group-hover:translate-x-1"/>
      </button>)}
    </div>
  </Modal>
}
