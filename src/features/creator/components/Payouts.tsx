import { AlertTriangle, ArrowRight, Loader2, RefreshCw, ShieldAlert, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import { useCreatorOrders, usePayoutAccount, useReconcilePayouts, type PayoutAccount } from '@/api/creator'
import { useNavigate } from 'react-router'
import { useBusinessBanks } from '@/api/transactions'
import { KitButton } from '@/components/ui/PaymentKit'
import { UnconfirmedError } from '@/lib/api-error'
import { formatMoney } from '@/lib/money'
import { paths } from '@/routes/paths'

/** Opens a wallet screen on the main account, where creator sales are paid (another one may be selected). */
const useOpenMainAccount = (account: PayoutAccount) => {
  const navigate = useNavigate()
  const { setSelectedBankId } = useBusinessBanks()
  return (path: string) => { if (account.id) setSelectedBankId(account.id); navigate(path) }
}

/** Shown only when the account sales are paid into is known to be off: the money waits until it is verified. */
export function PayoutAccountNotice() {
  const account = usePayoutAccount()
  const open = useOpenMainAccount(account)
  if (account.active !== false) return null
  return <section role="status" className="flex flex-col gap-4 rounded-2xl border border-[#F5C6C8] bg-[#FFF5F5] p-5 sm:flex-row sm:items-center">
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#FDE4E5] text-[#C72D34]"><ShieldAlert size={18}/></span>
    <div className="min-w-0 flex-1">
      <h2 className="text-sm font-extrabold">Your main account isn’t active yet</h2>
      <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{account.rejected ? 'Its verification was not approved. ' : ''}Money from your sales can’t enter {account.number ? `account ${account.number}` : 'it'} until it’s verified. Your sales are still recorded.</p>
    </div>
    <KitButton onClick={() => open(paths.kyc)} className="self-start sm:self-auto">Fix verification <ArrowRight size={13}/></KitButton>
  </section>
}

/** Whether this product's sales have reached the business's main account, and a way to retry the ones that haven't. */
export function ProductPayouts({ productId }: { productId: string }) {
  const orders = useCreatorOrders(productId)
  const account = usePayoutAccount()
  const open = useOpenMainAccount(account)
  const reconcile = useReconcilePayouts(productId)
  if (!orders.data) {
    if (!orders.isError) return null
    return <section aria-label="Payouts" className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-white p-5 text-xs">
      <span className="min-w-0 flex-1 text-muted-foreground">We couldn’t check if your sales have reached your account.</span>
      <KitButton variant="secondary" disabled={orders.isFetching} onClick={() => void orders.refetch()}>Try again</KitButton>
    </section>
  }
  const paid = orders.data.filter(order => order.paid && !order.bnpl && order.settled !== null)
  if (!paid.length) return null
  const waiting = paid.filter(order => !order.settled)
  const inactive = account.active === false

  const retry = () => reconcile.mutate(undefined, {
    onSuccess: ({ settled, unsettled }) => {
      if (unsettled) toast.warning(settled ? `${settled} paid in, ${unsettled} still waiting` : 'The money couldn’t be moved yet', { description: 'Please try again later, or contact support if it stays like this.' })
      else if (settled) toast.success('Money sent to your main account', { description: `${settled} sale${settled === 1 ? '' : 's'} paid in.` })
      else toast.info('Nothing left to move', { description: 'Your sales are up to date.' })
    },
    onError: error => (error instanceof UnconfirmedError
      ? toast.warning('We didn’t get a reply', { description: 'The money may already be in your account. Check it before you try again.' })
      : toast.error('Couldn’t move the money', { description: error.message })),
  })

  return <section aria-label="Payouts" className="rounded-2xl border border-border bg-white p-5">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent text-brand">{waiting.length ? <AlertTriangle size={18}/> : <Wallet size={18}/>}</span>
      <div className="min-w-0 flex-1">
        <h2 className="text-sm font-extrabold">{waiting.length ? `${waiting.length} sale${waiting.length === 1 ? '' : 's'} not in your account yet` : 'Your sales are in your main account'}</h2>
        <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{!waiting.length
          ? 'You can withdraw or transfer the money from there.'
          : inactive
            ? 'Finish verifying your main account first, then come back here to move the money.'
            : 'The buyer paid, but the money hasn’t entered your main account. You can move it now.'}</p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        {waiting.length > 0 && !inactive && <KitButton disabled={reconcile.isPending || orders.isFetching} onClick={retry}>{reconcile.isPending ? <Loader2 size={13} className="animate-spin"/> : <RefreshCw size={13}/>}Move to my account</KitButton>}
        <KitButton variant="secondary" onClick={() => open(paths.transactions)}>View account</KitButton>
      </div>
    </div>
    {waiting.length > 0 && <ul className="mt-4 divide-y divide-border rounded-xl border border-border">
      {waiting.slice(0, 5).map((order, index) => <li key={order.id || order.reference || index} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[11px]">
        <span className="min-w-0 font-bold [overflow-wrap:anywhere]">{order.reference || 'Sale'}</span>
        <span className="shrink-0 text-right">{order.net !== null && <b>{formatMoney(order.net, order.currency)} · </b>}<span className="font-bold text-[#9A5B00]">Waiting</span></span>
      </li>)}
      {waiting.length > 5 && <li className="px-4 py-2.5 text-[11px] text-muted-foreground">and {waiting.length - 5} more</li>}
    </ul>}
  </section>
}
