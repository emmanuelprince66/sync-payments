import { AlertTriangle, Loader2 } from 'lucide-react'
import { Link } from 'react-router'
import { KitButton } from '@/components/ui/PaymentKit'
import type { TransferFlow } from '../hooks/useTransferFlow'

/** In place of the PIN and the pay button while we find out what happened to a payment that got no answer. */
export function UnconfirmedPayment({ flow }: { flow: TransferFlow }) {
  if (flow.outcome === 'checking') return <div role="status" className="mt-6 flex items-center gap-3 rounded-xl border border-border bg-[#FAFAFA] p-4">
    <Loader2 size={20} className="shrink-0 animate-spin text-secondary"/>
    <div><p className="text-sm font-extrabold">Checking your payment…</p><p className="mt-1 text-xs leading-5 text-muted-foreground">The bank is taking longer than usual. Please don’t close this or pay again.</p></div>
  </div>
  return <div role="alert" className="mt-6 rounded-xl border border-[#F3D08A] bg-[#FFF9EA] p-4">
    <p className="flex items-center gap-2 text-sm font-extrabold text-[#7A5200]"><AlertTriangle size={17} className="shrink-0"/>We can’t confirm this payment yet</p>
    <p className="mt-2 text-xs leading-5 text-foreground">{flow.amount} to {flow.beneficiary?.name || flow.accountNumber} <b>may have gone through</b>. Please don’t send it again until you’ve checked, so it isn’t paid twice.</p>
    <div className="mt-4 grid gap-2 sm:grid-cols-2">
      <KitButton onClick={flow.checkAgain} className="min-h-11">Check again</KitButton>
      <Link to={flow.historyPath} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-white px-4 text-xs font-extrabold hover:bg-muted">{flow.isExpenseAccount ? 'See expense payments' : 'See transactions'}</Link>
    </div>
  </div>
}
