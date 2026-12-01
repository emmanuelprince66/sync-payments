import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { ArrowLeft, Mail, MessageSquare, Zap } from 'lucide-react'
import { toast } from 'sonner'
import { campaignPaymentUrl, useCampaignBusiness, useFundCampaignCredits } from '@/api/campaigns'
import { KitPage, KitPageHeader } from '@/components/ui/KitPage'
import { KitButton } from '@/components/ui/PaymentKit'
import { KitField } from '@/components/ui/KitForm'
import { paths } from '@/routes/paths'
import { isLive } from '@/api/http'

const CREDIT_RATE = 10
const PRESETS = [1000, 5000, 10000, 25000, 50000]
const money = (value: number) => `₦${value.toLocaleString('en-NG')}`

export default function CampaignFundPage() {
  const navigate = useNavigate()
  const business = useCampaignBusiness()
  const fund = useFundCampaignCredits()
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')
  const naira = Number(amount) || 0
  const units = Math.floor(naira / CREDIT_RATE)
  const currentBalance = Number(business.credits) || 0

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (!Number.isFinite(naira) || naira < CREDIT_RATE) return setError(`Enter at least ₦${CREDIT_RATE} to purchase a credit.`)
    fund.mutate(naira, {
      onSuccess: response => {
        const paymentUrl = campaignPaymentUrl(response)
        if (!paymentUrl) {
          if (!isLive()) {
            toast.success('Credits added')
            navigate(paths.campaigns)
            return
          }
          const message = 'The top-up was created, but the payment provider did not return a payment link.'
          setError(message)
          toast.error(message)
          return
        }
        try {
          const target = new URL(paymentUrl, window.location.origin)
          toast.success('Opening secure payment')
          if (target.origin === window.location.origin) navigate(`${target.pathname}${target.search}${target.hash}`)
          else window.location.assign(target.href)
        } catch {
          const message = 'The payment provider returned an invalid payment link.'
          setError(message)
          toast.error(message)
        }
      },
      onError: failure => {
        const message = failure instanceof Error ? failure.message : 'Could not start the credit top-up.'
        setError(message)
        toast.error(message)
      },
    })
  }

  return <KitPage>
    <KitPageHeader title="Get message credits" subtitle="Top up your balance to send SMS and email campaigns." actions={<KitButton variant="secondary" onClick={() => navigate(paths.campaigns)}><ArrowLeft size={14}/>Back to campaigns</KitButton>}/>
    <form onSubmit={submit} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,.7fr)]">
      <div className="space-y-4">
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-white p-5">
          <div><p className="text-[10px] font-bold text-muted-foreground">Available credits</p><p className="mt-1 text-2xl font-extrabold">{business.isLoading ? '—' : currentBalance.toLocaleString('en-NG')} units</p></div>
          <div><p className="text-[10px] font-bold text-muted-foreground">Used</p><p className="mt-1 text-lg font-extrabold">{Number(business.used).toLocaleString('en-NG')} units</p></div>
        </section>
        <section className="space-y-4 rounded-xl border border-border bg-white p-5">
          <div><h2 className="text-sm font-extrabold">Choose a top-up amount</h2><p className="mt-1 text-[11px] text-muted-foreground">₦{CREDIT_RATE} buys 1 credit unit.</p></div>
          <div className="flex flex-wrap gap-2">{PRESETS.map(preset => <button key={preset} type="button" aria-pressed={naira === preset} onClick={() => setAmount(String(preset))} className={`rounded-full border px-4 py-2 text-xs font-extrabold ${naira === preset ? 'border-secondary bg-accent text-brand' : 'border-border hover:border-secondary'}`}>{money(preset)}</button>)}</div>
          <KitField label="Amount (NGN)" type="number" min={CREDIT_RATE} step={1} inputMode="numeric" value={amount} onChange={event => setAmount(event.target.value)} placeholder="Enter amount"/>
          {error && <p role="alert" className="text-xs font-bold text-[#C72D34]">{error}</p>}
          <p className="text-[10px] text-muted-foreground">You will continue to a secure checkout to complete payment.</p>
        </section>
      </div>
      <aside className="space-y-4 rounded-xl border border-border bg-white p-5">
        <h2 className="text-sm font-extrabold">Top-up summary</h2>
        <div className="space-y-3 text-xs">
          <div className="flex justify-between gap-3"><span className="text-muted-foreground">Amount</span><b>{naira > 0 ? money(naira) : '—'}</b></div>
          <div className="flex justify-between gap-3"><span className="text-muted-foreground">Rate</span><b>{money(CREDIT_RATE)} / unit</b></div>
          <div className="flex justify-between gap-3"><span className="text-muted-foreground">Credits purchased</span><b>{units > 0 ? units.toLocaleString('en-NG') : '—'}</b></div>
          <div className="flex justify-between gap-3"><span className="text-muted-foreground">New balance</span><b className="text-brand">{units > 0 ? (currentBalance + units).toLocaleString('en-NG') : '—'} units</b></div>
        </div>
        <div className="border-t border-border pt-4">
          <p className="mb-3 text-[10px] font-extrabold text-muted-foreground">HOW CREDITS WORK</p>
          <p className="flex gap-2 text-[11px] leading-5 text-muted-foreground"><MessageSquare size={14} className="mt-0.5 shrink-0"/>1 unit sends 1 SMS (up to 160 characters).</p>
          <p className="mt-2 flex gap-2 text-[11px] leading-5 text-muted-foreground"><Mail size={14} className="mt-0.5 shrink-0"/>1 unit covers about 3 emails.</p>
        </div>
        <KitButton type="submit" className="w-full" loading={fund.isPending} disabled={units <= 0}><Zap size={14}/>Continue to payment</KitButton>
      </aside>
    </form>
  </KitPage>
}
