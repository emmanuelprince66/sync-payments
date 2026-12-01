import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { ArrowLeft, Check, Mail, MessageSquare, Users, Zap } from 'lucide-react'
import { toast } from 'sonner'
import { useCampaignBusiness, useCampaignEstimate, useCampaignGroups, useCampaignSegments, useCreateCampaign, type CampaignAudience, type CampaignChannel } from '@/api/campaigns'
import { KitEmpty, KitTextarea } from '@/components/ui/KitExtras'
import { KitField } from '@/components/ui/KitForm'
import { KitPage, KitPageHeader } from '@/components/ui/KitPage'
import { KitButton } from '@/components/ui/PaymentKit'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { paths } from '@/routes/paths'
import { CustomerPicker } from './components/CustomerPicker'

const CREDIT_RATE = 10
const formatCredits = (value: string | number) => {
  const amount = Number(value)
  return Number.isFinite(amount) ? amount.toLocaleString('en-NG', { maximumFractionDigits: 2 }) : '0'
}

export default function CampaignNewPage() {
  const navigate = useNavigate()
  const business = useCampaignBusiness()
  const groups = useCampaignGroups()
  const segments = useCampaignSegments()
  const create = useCreateCampaign()
  const [channel, setChannel] = useState<CampaignChannel>('SMS')
  const [name, setName] = useState('')
  const [subject, setSubject] = useState('')
  const [previewText, setPreviewText] = useState('')
  const [message, setMessage] = useState('')
  const [sendToAll, setSendToAll] = useState(false)
  const [customerIds, setCustomerIds] = useState<string[]>([])
  const [groupIds, setGroupIds] = useState<string[]>([])
  const [segmentIds, setSegmentIds] = useState<string[]>([])
  const [error, setError] = useState('')
  const isEmail = channel === 'EMAIL'
  const audience: CampaignAudience = {
    channel,
    send_to_all: sendToAll,
    customer_ids: sendToAll ? [] : customerIds,
    group_ids: sendToAll ? [] : groupIds,
    segment_ids: sendToAll ? [] : segmentIds,
  }
  const hasAudience = sendToAll || customerIds.length > 0 || groupIds.length > 0 || segmentIds.length > 0
  const estimate = useCampaignEstimate(audience)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (!name.trim()) return setError('Enter a campaign name.')
    if (isEmail && !subject.trim()) return setError('Enter an email subject.')
    if (!message.trim()) return setError(isEmail ? 'Enter the email content.' : 'Enter the SMS message.')
    if (!hasAudience) return setError('Choose customers, groups, segments, or send to everyone.')
    if (!estimate.data) return setError('Wait for the credit estimate before sending.')
    if (!estimate.data.sufficient) return setError('There are not enough message credits for this campaign.')

    create.mutate({ input: {
      ...audience,
      name: name.trim(),
      title: isEmail ? subject.trim() : name.trim(),
      message: message.trim(),
      ...(isEmail && previewText.trim() ? { preview_text: previewText.trim() } : {}),
    } }, {
      onSuccess: () => { toast.success('Campaign sent successfully'); navigate(paths.campaigns) },
      onError: failure => {
        const messageText = failure instanceof Error ? failure.message : 'Could not send this campaign.'
        setError(messageText)
        toast.error(messageText)
      },
    })
  }

  return <KitPage>
    <KitPageHeader title="Create campaign" subtitle="Write your message, choose an audience, and review its credit estimate." actions={<KitButton variant="secondary" onClick={() => navigate(paths.campaigns)}><ArrowLeft size={14}/>Back to campaigns</KitButton>}/>
    <form onSubmit={submit} className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,.7fr)]">
      <div className="min-w-0 space-y-5">
        <section className="space-y-4 rounded-xl border border-border bg-white p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><h2 className="text-sm font-extrabold">Message details</h2><p className="mt-1 text-[11px] text-muted-foreground">Choose a delivery channel and compose your message.</p></div>
            <Select aria-label="Campaign channel" value={channel} onValueChange={value => setChannel(value === 'EMAIL' ? 'EMAIL' : 'SMS')} options={[{ value: 'SMS', label: 'SMS' }, { value: 'EMAIL', label: 'Email' }]} className="w-full sm:w-40"/>
          </div>
          <KitField label="Campaign name" value={name} onChange={event => setName(event.target.value)} placeholder="e.g. Weekend offer" maxLength={50}/>
          {isEmail && <>
            <KitField label="Email subject" value={subject} onChange={event => setSubject(event.target.value)} placeholder="Subject your customers will see" maxLength={100}/>
            <KitField label="Preview text (optional)" value={previewText} onChange={event => setPreviewText(event.target.value)} placeholder="A short inbox preview" maxLength={150}/>
          </>}
          <KitTextarea label={isEmail ? 'Email content' : 'SMS message'} value={message} onChange={event => setMessage(event.target.value)} placeholder={isEmail ? 'Write your email message...' : 'Write your SMS message...'} rows={isEmail ? 10 : 6}/>
          {isEmail && <p className="text-[10px] text-muted-foreground">Email content will be sent as written. Check links and spelling before sending.</p>}
        </section>

        <section className="space-y-4 rounded-xl border border-border bg-white p-5">
          <div><h2 className="text-sm font-extrabold">Audience</h2><p className="mt-1 text-[11px] text-muted-foreground">You can combine customer, group, and segment selections.</p></div>
          <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${sendToAll ? 'border-secondary bg-accent' : 'border-border'}`}>
            <input type="checkbox" checked={sendToAll} onChange={event => setSendToAll(event.target.checked)} className="mt-0.5"/>
            <span><span className="block text-xs font-extrabold">Send to all customers</span><span className="mt-1 block text-[10px] text-muted-foreground">All customers reachable by the selected channel. Other selections will be ignored.</span></span>
          </label>
          <div className={`space-y-3 ${sendToAll ? 'pointer-events-none opacity-50' : ''}`}>
            <CustomerPicker selected={customerIds} onChange={setCustomerIds}/>
            <section className="rounded-xl border border-border p-3">
              <h3 className="text-xs font-extrabold">Customer groups</h3>
              {groups.isLoading ? <Skeleton className="mt-3 h-16 rounded-lg"/>
                : groups.isError ? <p role="alert" className="mt-3 text-xs font-bold text-[#C72D34]">Could not load groups.</p>
                  : groups.data?.length ? <div className="mt-2 max-h-40 space-y-1 overflow-y-auto">{groups.data.map(group => <label key={group.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 hover:bg-muted">
                    <input type="checkbox" checked={groupIds.includes(group.id)} onChange={event => setGroupIds(current => event.target.checked ? [...current, group.id] : current.filter(id => id !== group.id))}/>
                    <span className="min-w-0 flex-1 truncate text-xs font-bold">{group.name}</span><span className="text-[10px] text-muted-foreground">{group.recipients}</span>
                  </label>)}</div>
                    : <p className="mt-2 text-xs text-muted-foreground">No groups yet. You can create one from the Groups tab.</p>}
            </section>
            <section className="rounded-xl border border-border p-3">
              <h3 className="text-xs font-extrabold">Customer segments</h3>
              {segments.isLoading ? <Skeleton className="mt-3 h-12 rounded-lg"/>
                : segments.isError ? <p role="alert" className="mt-3 text-xs font-bold text-[#C72D34]">Could not load segments.</p>
                  : segments.data?.length ? <div className="mt-3 flex flex-wrap gap-2">{segments.data.map(segment => {
                    const selected = segmentIds.includes(segment.id)
                    return <button key={segment.id} type="button" aria-pressed={selected} onClick={() => setSegmentIds(current => selected ? current.filter(id => id !== segment.id) : [...current, segment.id])} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-bold ${selected ? 'border-secondary bg-accent text-brand' : 'border-border hover:border-secondary'}`}><span>{segment.name}</span><span className="text-muted-foreground">{segment.recipients}</span>{selected && <Check size={12}/>}</button>
                  })}</div>
                    : <KitEmpty icon={<Users size={15}/>} title="No segments available" note="Customer segments will appear here when available." className="py-5"/>}
            </section>
          </div>
        </section>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
        <section className="rounded-xl border border-border bg-white p-5">
          <h2 className="flex items-center gap-2 text-sm font-extrabold"><Zap size={15} className="text-brand"/>Credit estimate</h2>
          {!hasAudience ? <p className="mt-4 text-xs text-muted-foreground">Choose an audience to see the estimate.</p>
            : estimate.isError ? <p role="alert" className="mt-4 text-xs font-bold text-[#C72D34]">Could not estimate credits. Adjust the audience or try again.</p>
              : estimate.isFetching && !estimate.data ? <Skeleton className="mt-4 h-28 rounded-lg"/>
                : estimate.data ? <div className="mt-4 space-y-3">
                  {[
                    ['Customers selected', String(estimate.data.total)],
                    ['Will receive it', String(estimate.data.reachable)],
                    [`Credits per ${isEmail ? 'email' : 'SMS'}`, formatCredits(estimate.data.unitCost)],
                    ['Credits required', formatCredits(estimate.data.required)],
                    ['Available credits', formatCredits(estimate.data.balance)],
                    ['Remaining after send', formatCredits(estimate.data.remaining)],
                  ].map(([label, value], index) => <div key={label} className={`flex justify-between gap-3 text-xs ${index === 5 ? 'border-t border-border pt-3 font-extrabold' : ''}`}><span className="text-muted-foreground">{label}</span><span className={index === 5 && !estimate.data?.sufficient ? 'font-extrabold text-[#C72D34]' : 'font-extrabold'}>{value}</span></div>)}
                  {estimate.data.unreachable > 0 && <p className="rounded-lg bg-muted p-3 text-[10px] leading-4 text-muted-foreground">{estimate.data.unreachable} selected {isEmail ? 'do not have an email address' : 'do not have a usable phone number'} and will not receive or be charged for this message.</p>}
                  {!estimate.data.sufficient && <p className="rounded-lg bg-[#FFF0F0] p-3 text-[10px] font-bold text-[#C72D34]">Not enough credits. Get more credits before sending.</p>}
                </div>
                  : <Skeleton className="mt-4 h-28 rounded-lg"/>}
        </section>
        <section className="rounded-xl border border-border bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-extrabold">{isEmail ? <Mail size={14}/> : <MessageSquare size={14}/>} Sender</div>
          <p className="mt-2 text-xs text-muted-foreground">{isEmail ? business.name || 'Your business' : business.senderId || business.name || 'Your business'}{!isEmail && !business.senderId ? ' · sender ID may need approval' : ''}</p>
          <p className="mt-3 text-[10px] text-muted-foreground">Available message credits: {formatCredits(business.credits)}</p>
        </section>
        {error && <p role="alert" className="rounded-lg bg-[#FFF0F0] p-3 text-xs font-bold text-[#C72D34]">{error}</p>}
        <KitButton type="submit" className="w-full" loading={create.isPending} disabled={!estimate.data?.sufficient || estimate.isFetching}><Zap size={14}/>Send campaign</KitButton>
        <p className="text-center text-[10px] text-muted-foreground">Rate reference: ₦{CREDIT_RATE} per credit · 1 credit covers 1 SMS or about 3 emails.</p>
      </aside>
    </form>
  </KitPage>
}
