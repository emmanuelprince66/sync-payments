import { Check, Copy, ExternalLink, Link2, Share2 } from 'lucide-react'
import { toast } from 'sonner'
import { KitButton } from '@/components/ui/PaymentKit'
import { useClipboard } from '@/hooks/useClipboard'

/**
 * The link a creator shares to sell one product: shown in full, with Copy, Share (the phone's own share sheet:
 * WhatsApp, Instagram…) and Open. Until the product is published there is nothing for buyers to open, so it says so.
 */
export function ProductLink({ url, title, published, onEdit }: { url: string; title: string; published: boolean; onEdit: () => void }) {
  const { copied, copy } = useClipboard()
  const ready = published && Boolean(url)
  const canShare = typeof navigator !== 'undefined' && 'share' in navigator
  const share = async () => {
    try {
      await navigator.share({ title, url })
    } catch (error) {
      // Closing the share sheet is not an error.
      if (!(error instanceof DOMException && error.name === 'AbortError')) toast.error('Couldn’t open sharing', { description: 'Copy the link instead.' })
    }
  }
  return <section className="flex flex-col gap-4 rounded-2xl border border-[#F3D9BE] bg-[#FFFAF4] p-5 md:flex-row md:items-center sm:p-6">
    <div className="flex min-w-0 flex-1 items-start gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#FFEBD5] text-secondary"><Link2 size={17}/></span>
      <div className="min-w-0">
        <h2 className="text-sm font-extrabold">Your sales link</h2>
        {ready
          ? <a href={url} target="_blank" rel="noopener noreferrer" className="mt-1 block text-sm font-bold text-brand underline-offset-2 [overflow-wrap:anywhere] hover:underline">{url.replace(/^https?:\/\//, '')}</a>
          : <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{published ? 'Choose your link name in Pricing & link to get your link.' : 'Publish this product to get a link you can share with buyers.'}</p>}
      </div>
    </div>
    {ready
      ? <div className="flex gap-2 [&>*]:min-h-11 max-md:[&>*]:flex-1">
        <KitButton onClick={() => void copy(url)}>{copied ? <><Check size={14}/>Copied</> : <><Copy size={14}/>Copy link</>}</KitButton>
        {canShare && <KitButton variant="secondary" onClick={() => void share()}><Share2 size={14}/>Share</KitButton>}
        <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-white px-4 text-xs font-extrabold hover:bg-muted"><ExternalLink size={14}/>Open</a>
      </div>
      : <KitButton onClick={onEdit} className="min-h-11">{published ? 'Choose link name' : 'Finish and publish'}</KitButton>}
  </section>
}

/** The same link on a product card: one tap to copy. */
export function CopyLinkRow({ url }: { url: string }) {
  const { copied, copy } = useClipboard()
  return <button type="button" onClick={() => void copy(url)} aria-label={`Copy link ${url}`} className="mt-3 flex min-h-10 w-full items-center gap-2 rounded-lg bg-[#FFFAF4] px-3 text-left text-[11px] font-bold hover:bg-[#FFF1E0]">
    <Link2 size={13} className="shrink-0 text-secondary"/>
    <span className="min-w-0 flex-1 truncate text-muted-foreground">{url.replace(/^https?:\/\//, '')}</span>
    <span className="inline-flex shrink-0 items-center gap-1 font-extrabold text-brand">{copied ? <><Check size={12}/>Copied</> : <><Copy size={12}/>Copy</>}</span>
  </button>
}
