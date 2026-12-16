import { ManageCustomersTabs } from '@/components/layout/ManageCustomersTabs'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Mail, MessageSquare, Plus, Search, Settings, Users, Zap } from 'lucide-react'
import { toast } from 'sonner'
import { useCampaignBusiness, useCampaignCreditUsage, useCampaignGroups, useCampaigns, useCreateCampaignGroup, useSetCampaignSenderId } from '@/api/campaigns'
import { KitEmpty, KitModal } from '@/components/ui/KitExtras'
import { KitField } from '@/components/ui/KitForm'
import { KitPage, KitPageHeader } from '@/components/ui/KitPage'
import { KitButton } from '@/components/ui/PaymentKit'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { usePermissions } from '@/hooks/usePermissions'
import { paths } from '@/routes/paths'
import { CustomerPicker } from './components/CustomerPicker'
import { isReloading } from '@/lib/query-state'

type CampaignTab = 'campaigns' | 'groups' | 'usage' | 'settings'

const TABS: { value: CampaignTab; label: string }[] = [
  { value: 'campaigns', label: 'Campaigns' },
  { value: 'groups', label: 'Groups' },
  { value: 'usage', label: 'Credit usage' },
  { value: 'settings', label: 'Settings' },
]

const channelLabel = (channel: string) => channel === 'EMAIL' ? 'Email' : 'SMS'
const formattedDate = (value: string) => {
  const date = new Date(value)
  return value && !Number.isNaN(date.getTime()) ? date.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
}
const credits = (value: string | number) => {
  const amount = Number(value)
  return Number.isFinite(amount) ? amount.toLocaleString('en-NG', { maximumFractionDigits: 2 }) : '0'
}

function GroupForm({ onClose }: { onClose: () => void }) {
  const create = useCreateCampaignGroup()
  const [name, setName] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [error, setError] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (!name.trim()) return setError('Enter a group name.')
    if (selected.length === 0) return setError('Select at least one customer.')
    create.mutate({ name: name.trim(), customerIds: selected }, {
      onSuccess: () => { toast.success('Customer group created'); onClose() },
      onError: failure => toast.error(failure instanceof Error ? failure.message : 'Could not create the group.'),
    })
  }

  return <form onSubmit={submit} className="flex max-h-[75dvh] flex-col gap-4">
    <KitField label="Group name" value={name} onChange={event => setName(event.target.value)} placeholder="e.g. VIP customers"/>
    <CustomerPicker selected={selected} onChange={setSelected}/>
    {error && <p role="alert" className="text-xs font-bold text-[#C72D34]">{error}</p>}
    <div className="flex justify-end gap-2">
      <KitButton type="button" variant="secondary" onClick={onClose}>Cancel</KitButton>
      <KitButton type="submit" loading={create.isPending}>Create group</KitButton>
    </div>
  </form>
}

function GroupsPanel({ canManage }: { canManage: boolean }) {
  const groups = useCampaignGroups()
  const [creating, setCreating] = useState(false)
  return <section className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h2 className="text-sm font-extrabold">Customer groups</h2><p className="mt-1 text-[11px] text-muted-foreground">Save a reusable audience for your SMS and email campaigns.</p></div>
      {canManage && <KitButton onClick={() => setCreating(true)}><Plus size={14}/>Create group</KitButton>}
    </div>
    {groups.isLoading ? <div className="grid gap-3 sm:grid-cols-2">{[0, 1].map(item => <Skeleton key={item} className="h-20 rounded-xl"/>)}</div>
      : groups.isError ? <div role="alert" className="rounded-xl bg-[#FFF0F0] p-4 text-xs font-bold text-[#C72D34]">Could not load customer groups.</div>
        : groups.data?.length ? <div className="grid gap-3 sm:grid-cols-2">{groups.data.map(group => <article key={group.id} className="flex items-center gap-3 rounded-xl border border-border bg-white p-4">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-brand"><Users size={17}/></span>
          <span className="min-w-0 flex-1"><b className="block truncate text-sm">{group.name}</b><span className="text-[11px] text-muted-foreground">{group.recipients} customers</span></span>
        </article>)}</div>
          : <KitEmpty icon={<Users size={18}/>} title="No groups yet" note="Create a group to quickly reach a saved set of customers." action={canManage ? <KitButton onClick={() => setCreating(true)}><Plus size={14}/>Create group</KitButton> : undefined}/>}
    {creating && <KitModal open onClose={() => setCreating(false)} title="Create customer group" icon={<Users size={15}/>} bodyClassName="p-5">
      <GroupForm onClose={() => setCreating(false)}/>
    </KitModal>}
  </section>
}

function UsagePanel() {
  const [page, setPage] = useState(1)
  const [channel, setChannel] = useState('')
  const usage = useCampaignCreditUsage({ page, channel })
  return <section className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h2 className="text-sm font-extrabold">Message credit usage</h2><p className="mt-1 text-[11px] text-muted-foreground">Track campaign sends and top-ups.</p></div>
      <Select aria-label="Filter credit usage by channel" value={channel || 'ALL'} onValueChange={value => { setChannel(value === 'ALL' ? '' : value); setPage(1) }} options={[{ value: 'ALL', label: 'All channels' }, { value: 'SMS', label: 'SMS' }, { value: 'EMAIL', label: 'Email' }]} className="w-full sm:w-44"/>
    </div>
    {usage.data && <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {[
        ['Messages sent', usage.data.messagesSent == null ? '—' : usage.data.messagesSent.toLocaleString()],
        ['SMS sent', usage.data.smsSent.toLocaleString()],
        ['Emails sent', usage.data.emailSent.toLocaleString()],
        ['Credits used', credits(usage.data.creditsUsed)],
      ].map(([label, value]) => <div key={label} className="rounded-xl border border-border bg-white p-4"><p className="text-lg font-extrabold">{value}</p><p className="mt-1 text-[10px] text-muted-foreground">{label}</p></div>)}
    </div>}
    {isReloading(usage) ? <Skeleton className="h-48 rounded-xl"/>
      : usage.isError ? <div role="alert" className="rounded-xl bg-[#FFF0F0] p-4 text-xs font-bold text-[#C72D34]">Could not load credit usage.</div>
        : usage.data?.rows.length ? <div className="overflow-x-auto rounded-xl border border-border bg-white">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="bg-muted text-[10px] uppercase tracking-wide text-muted-foreground"><tr>{['Activity', 'Channel', 'Recipients', 'Credits', 'Balance', 'Date'].map(label => <th key={label} className="px-4 py-3 font-extrabold">{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-border">{usage.data.rows.map(row => <tr key={row.id}><td className="px-4 py-3"><b>{row.title || row.type}</b><span className="mt-0.5 block text-[10px] text-muted-foreground">{row.type}</span></td><td className="px-4 py-3">{row.channel}</td><td className="px-4 py-3">{row.recipients}</td><td className="px-4 py-3 font-bold">{credits(row.units)}</td><td className="px-4 py-3">{row.balance ? credits(row.balance) : '—'}</td><td className="px-4 py-3">{formattedDate(row.createdAt)}</td></tr>)}</tbody>
          </table>
          <div className="flex items-center justify-between border-t border-border px-4 py-3 text-[11px]"><span>{usage.data.total} entries</span><div className="flex gap-2"><KitButton variant="secondary" disabled={page <= 1} onClick={() => setPage(current => current - 1)}>Previous</KitButton><span className="self-center">{page} / {usage.data.pages}</span><KitButton variant="secondary" disabled={page >= usage.data.pages} onClick={() => setPage(current => current + 1)}>Next</KitButton></div></div>
        </div>
          : <KitEmpty icon={<Zap size={18}/>} title="No credit activity yet" note="Campaign sends and message credit top-ups will appear here."/>}
  </section>
}

function SettingsPanel({ senderId, canManage }: { senderId: string; canManage: boolean }) {
  const mutation = useSetCampaignSenderId()
  const [value, setValue] = useState(senderId)
  const [error, setError] = useState('')
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const sender = value.trim()
    if (!sender) return setError('Enter a sender ID.')
    if (!canManage) return
    setError('')
    mutation.mutate(sender, {
      onSuccess: () => toast.success('Sender ID request submitted'),
      onError: failure => toast.error(failure instanceof Error ? failure.message : 'Could not submit the sender ID.'),
    })
  }
  return <section className="max-w-2xl rounded-xl border border-border bg-white p-5">
    <div className="flex items-start gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-brand"><Settings size={17}/></span><div><h2 className="text-sm font-extrabold">SMS sender ID</h2><p className="mt-1 text-[11px] leading-5 text-muted-foreground">Recipients see this name on SMS messages. Sender IDs may require approval before use.</p></div></div>
    <form onSubmit={submit} className="mt-5 space-y-3">
      <KitField label="Sender ID" value={value} onChange={event => setValue(event.target.value)} placeholder="Your business name" disabled={!canManage}/>
      {error && <p role="alert" className="text-xs font-bold text-[#C72D34]">{error}</p>}
      {canManage && <KitButton type="submit" loading={mutation.isPending}>{senderId ? 'Update sender ID' : 'Request sender ID'}</KitButton>}
    </form>
  </section>
}

export default function CampaignsPage() {
  const navigate = useNavigate()
  const { canManageCampaigns } = usePermissions()
  const business = useCampaignBusiness()
  const campaigns = useCampaigns()
  const [tab, setTab] = useState<CampaignTab>('campaigns')
  const [search, setSearch] = useState('')
  const filtered = (campaigns.data ?? []).filter(campaign => `${campaign.name} ${campaign.title} ${campaign.message} ${campaign.channel}`.toLowerCase().includes(search.trim().toLowerCase()))

  return <KitPage>
    <ManageCustomersTabs/>
    <KitPageHeader title="Campaigns" subtitle="Send SMS and email campaigns to your customers." actions={<div className="flex flex-wrap gap-2">
      {canManageCampaigns && <KitButton variant="secondary" onClick={() => navigate(paths.campaignFund)}><Zap size={14}/>Get credits</KitButton>}
      {canManageCampaigns && <KitButton onClick={() => navigate(paths.campaignNew)}><Plus size={14}/>Create campaign</KitButton>}
    </div>}/>

    <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-white p-4">
      <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-brand"><Zap size={17}/></span><div><p className="text-xs font-extrabold">Message credits</p><p className="mt-1 text-[10px] text-muted-foreground">Available {business.isLoading ? '…' : `${credits(business.credits)} units`} · Used {credits(business.used)} units</p></div></div>
      <div className="flex gap-4 text-[10px]"><span className="inline-flex items-center gap-1"><MessageSquare size={13}/>SMS</span><span className="inline-flex items-center gap-1"><Mail size={13}/>Email</span></div>
    </section>

    <div role="tablist" aria-label="Campaign sections" className="no-scrollbar flex gap-1 overflow-x-auto border-b border-border">
      {TABS.map(item => <button key={item.value} type="button" role="tab" aria-selected={tab === item.value} onClick={() => setTab(item.value)} className={`-mb-px shrink-0 border-b-2 px-4 py-3 text-[11px] font-extrabold ${tab === item.value ? 'border-secondary text-brand' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>{item.label}</button>)}
    </div>

    {tab === 'campaigns' && <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-sm font-extrabold">Campaign history</h2><p className="mt-1 text-[11px] text-muted-foreground">Review previous SMS and email sends.</p></div><label className="flex h-10 w-full items-center gap-2 rounded-xl border border-border bg-white px-3 sm:w-64"><Search size={14} className="text-muted-foreground"/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search campaigns" className="w-full bg-transparent text-xs outline-none"/></label></div>
      {campaigns.isLoading ? <div className="grid gap-3 sm:grid-cols-2">{[0, 1].map(item => <Skeleton key={item} className="h-36 rounded-xl"/>)}</div>
        : campaigns.isError ? <div role="alert" className="rounded-xl bg-[#FFF0F0] p-4 text-xs font-bold text-[#C72D34]">Could not load campaigns.</div>
          : filtered.length ? <div className="grid gap-3 sm:grid-cols-2">{filtered.map(campaign => <article key={campaign.id} className="min-w-0 rounded-xl border border-border bg-white p-4">
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="truncate text-sm font-extrabold">{campaign.name || campaign.title || 'Campaign'}</h3><p className="mt-1 text-[10px] text-muted-foreground">{formattedDate(campaign.createdAt)} · {campaign.recipients} recipients</p></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-[9px] font-extrabold ${campaign.channel === 'EMAIL' ? 'bg-[#EAF2FF] text-[#1367D8]' : 'bg-accent text-brand'}`}>{channelLabel(campaign.channel)}</span></div>
            {campaign.title && campaign.title !== campaign.name && <p className="mt-3 truncate text-xs font-bold">{campaign.title}</p>}
            <p className="mt-2 line-clamp-3 whitespace-pre-wrap break-words text-[11px] leading-5 text-muted-foreground">{campaign.message}</p>
            <p className="mt-3 text-[10px] font-bold text-muted-foreground">Status: {campaign.status}</p>
          </article>)}</div>
            : <KitEmpty icon={<MessageSquare size={18}/>} title={search ? 'No campaigns match' : 'No campaigns yet'} note={search ? 'Try another search.' : 'Create a campaign to send your first SMS or email.'} action={!search && canManageCampaigns ? <KitButton onClick={() => navigate(paths.campaignNew)}><Plus size={14}/>Create campaign</KitButton> : undefined}/>}
    </section>}

    {tab === 'groups' && <GroupsPanel canManage={canManageCampaigns}/>}
    {tab === 'usage' && <UsagePanel/>}
    {tab === 'settings' && <SettingsPanel key={business.senderId} senderId={business.senderId} canManage={canManageCampaigns}/>}
  </KitPage>
}
