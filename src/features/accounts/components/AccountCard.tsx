import { useState } from 'react'
import { Check, Copy, Download, Eye, EyeOff, Landmark, Send } from 'lucide-react'
import { Skeleton } from '@/components/ui/Skeleton'
import { useBusinessCurrency } from '@/hooks/useCurrencySymbol'
import { useClipboard } from '@/hooks/useClipboard'
import { useFormatMoney } from '@/hooks/useFormatMoney'
import { cn } from '@/lib/cn'
import { groupAccount } from '@/features/transactions/format'
import { AccountPaymentStickerModal } from './AccountPaymentStickerModal'

export type AccountCardData = { accountNumber: string; bankName: string; accountName: string; balance: number }

/** The design's dark collection-account card: balance (with the eye toggle) on top, account details below. */
export function AccountCard({ account, loading, compact = false, allowDownload = false, onTransfer }: { account: AccountCardData | null; loading?: boolean; compact?: boolean; allowDownload?: boolean; onTransfer?: () => void }) {
  const { copied, copy } = useClipboard(1600)
  const money = useFormatMoney()
  const { code } = useBusinessCurrency()
  const [stickerOpen, setStickerOpen] = useState(false)
  const [balanceVisible, setBalanceVisible] = useState(true)
  const number = account?.accountNumber ?? ''
  const balance = account?.balance ?? 0

  return <>
  <section className={cn('relative min-w-0 overflow-hidden hero-gradient text-white', compact ? 'rounded-2xl p-5' : 'rounded-[22px] p-6 md:p-7')}>
    <div className="absolute -right-10 -top-16 h-48 w-48 rounded-full border-[32px] border-white/[.035]"/>
    <div className="absolute -bottom-14 right-28 h-32 w-32 rounded-full border-[24px] border-secondary/10"/>
    <div className="relative">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.15em] text-white/55"><Landmark size={13} className="shrink-0"/> {code} collection account</div>
        <span className="shrink-0 rounded-full border border-white/10 bg-white/10 px-3 py-1 text-[10px] font-extrabold text-[#FFD3A7]">{number ? 'ACTIVE' : 'PENDING'}</span>
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-white/45">Available balance</p>
          {loading ? <Skeleton className="mt-2 h-9 w-44 bg-white/10"/> : <div className="mt-1.5 flex items-center gap-2.5">
            <p className={cn('font-extrabold tracking-[-0.02em] [overflow-wrap:anywhere]', compact ? 'text-2xl' : 'text-3xl md:text-[34px]')}>{balanceVisible ? money(balance) : `${money(0).replace(/[\d.,\s]/g, '')} • • • • • •`}</p>
            <button type="button" aria-label={balanceVisible ? 'Hide balance' : 'Show balance'} onClick={() => setBalanceVisible(visible => !visible)} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/10 text-white/70 transition hover:bg-white/15 hover:text-white">
              {balanceVisible ? <EyeOff size={14}/> : <Eye size={14}/>}
            </button>
          </div>}
          {!loading && balance < 10000 && !compact && <p className="mt-1 text-[10px] font-semibold text-white/45">Add money or share your account number to grow this balance.</p>}
        </div>
        {(onTransfer || allowDownload) && <div className="flex flex-wrap gap-2">
          {allowDownload && <button type="button" disabled={!number} onClick={() => setStickerOpen(true)} className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-[11px] font-extrabold hover:bg-white/15 disabled:opacity-50">
            <Download size={14}/>Download sticker
          </button>}
          {onTransfer && <button type="button" onClick={onTransfer} className="flex items-center gap-2 rounded-xl bg-secondary px-5 py-3 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(255,127,0,.3)] transition hover:brightness-105">
            <Send size={15}/>Transfer
          </button>}
        </div>}
      </div>

      <div className={cn('flex flex-wrap items-center justify-between gap-3 border-t border-white/10', compact ? 'mt-5 pt-4' : 'mt-6 pt-5')}>
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-white/45">Account number</p>
          {loading ? <Skeleton className="mt-1.5 h-6 w-40 bg-white/10"/> : <>
            <p className="mt-1 text-lg font-extrabold tracking-[0.06em]">{number ? groupAccount(number) : 'No account yet'}</p>
            <p className="mt-0.5 truncate text-[11px] text-white/55">{account ? `${account.bankName || 'Bank'} · ${account.accountName}` : 'Complete verification to open your account'}</p>
          </>}
        </div>
        {number && <button type="button" onClick={() => void copy(`${account?.accountName} · ${account?.bankName} · ${number}`)} className="flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/10 px-3 text-[11px] font-extrabold text-white/80 transition hover:bg-white/15 hover:text-white">
          {copied ? <Check size={13}/> : <Copy size={13}/>}
          {copied ? 'Copied' : 'Copy details'}
        </button>}
      </div>
    </div>
  </section>
  {allowDownload && <AccountPaymentStickerModal open={stickerOpen} onClose={() => setStickerOpen(false)} account={account}/>}
  </>
}
