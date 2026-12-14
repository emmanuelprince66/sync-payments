import { toast } from 'sonner'
import { useCreatorProfile } from '@/api/creator'
import { env } from '@/config/env'
import { creatorPreviewPath } from '@/routes/paths'
import { useCreatorDrafts, type BuilderKind, type ProductDraft } from './draftStore'

/**
 * Previews open in their own tab. The builder's draft only lives in memory, so it is handed over through
 * localStorage: the builder writes a copy, the preview tab reads it on load. Picked-but-unsaved images are
 * blob links, which other tabs of the same site can still show while the builder tab stays open.
 */
const KEY = 'syncpay-creator-preview'
const tabName = (kind: BuilderKind) => `syncpay-preview-${kind}`

function share(kind: BuilderKind) {
  const { drafts, author, handle } = useCreatorDrafts.getState()
  const draft: ProductDraft = { ...drafts[kind], pendingImages: {}, pendingFile: null, pendingPreview: null }
  try {
    localStorage.setItem(KEY, JSON.stringify({ kind, draft, author: { ...author, pendingImage: null }, handle }))
  } catch {
    // Storage full or blocked: the preview tab falls back to what it has.
  }
}

/** In the preview tab: take over the draft the builder handed over, if it is for this kind of product. */
export function receivePreview(kind: BuilderKind) {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { kind: BuilderKind; draft: ProductDraft; author: ReturnType<typeof useCreatorDrafts.getState>['author']; handle: string } | null
    if (!saved || saved.kind !== kind) return
    useCreatorDrafts.setState(state => ({ drafts: { ...state.drafts, [kind]: saved.draft }, author: saved.author, handle: saved.handle }))
  } catch {
    // Unreadable copy: show the defaults.
  }
}

/** Open (or refresh) the preview tab for this product with the current draft. */
export function openPreviewTab(kind: BuilderKind) {
  share(kind)
  window.open(creatorPreviewPath(kind), tabName(kind))
}

/**
 * For actions that save first: open the tab now, while the click still counts (browsers block tabs opened
 * after a wait), then point it at the preview once the save is done, or close it if the save failed.
 */
export function reservePreviewTab(kind: BuilderKind) {
  const tab = window.open('', tabName(kind))
  return {
    show: () => {
      share(kind)
      if (tab && !tab.closed) { tab.location.href = creatorPreviewPath(kind); tab.focus() } else window.open(creatorPreviewPath(kind), tabName(kind))
    },
    cancel: () => { if (tab && !tab.closed && tab.location.href === 'about:blank') tab.close() },
  }
}

/** Any other page (the public storefront) in a new tab. */
export const openInNewTab = (url: string) => { window.open(url, '_blank', 'noopener') }

/** The creator's public page on the creator site: their storefront, or one product's sales page. */
export const publicPageUrl = (handle: string, slug = '') => `${env.creatorSiteUrl}/${encodeURIComponent(handle)}${slug ? `/${encodeURIComponent(slug)}` : ''}`

/**
 * "View storefront": live, the creator's real public page in a new tab (once they have a link name);
 * with sample data, the preview tab.
 */
export function useOpenStorefront(live: boolean) {
  const profile = useCreatorProfile()
  return (slug = '', kind: BuilderKind = 'ebook') => {
    if (!live) { openPreviewTab(kind); return }
    const handle = profile.data?.handle
    if (!handle) { toast.info('Choose your link name first', { description: 'Set it in a product’s Pricing & link step, then publish the product.' }); return }
    openInNewTab(publicPageUrl(handle, slug))
  }
}
