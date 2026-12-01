import { ArrowRight, BookOpen, Clock3, Code2, Copy, CreditCard, Eye, Landmark, ShieldCheck, UserRoundCheck } from 'lucide-react'
import { KitPage, KitPageHeader } from '@/components/ui/KitPage'

const products = [
  { icon: CreditCard, title: 'Online payments', description: 'Accept card, mobile money, and bank payments.' },
  { icon: UserRoundCheck, title: 'Identity verification', description: 'Verify customer identity and business records.' },
  { icon: Landmark, title: 'Virtual accounts', description: 'Create dedicated accounts for collections.' },
]

const steps = [
  { title: 'Install the SDK', description: 'SDK setup instructions will be available soon.' },
  { title: 'Initialize your client', description: 'Create your test credentials when developer access opens.' },
  { title: 'Create a payment', description: 'Payment examples and API documentation are coming soon.' },
]

function ComingSoonBadge() {
  return <span className="rounded-full bg-[#FFF1E4] px-2.5 py-1 text-[10px] font-extrabold text-brand">Coming soon</span>
}

function DisabledSwitch({ label }: { label: string }) {
  return <button
    type="button"
    role="switch"
    aria-label={label}
    aria-checked={false}
    disabled
    className="relative h-5 w-9 shrink-0 cursor-not-allowed rounded-full bg-[#D7D8DA] opacity-70"
  >
    <span className="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow-sm"/>
  </button>
}

export default function DevelopersPage() {
  return <KitPage>
    <KitPageHeader
      eyebrow="Developer workspace"
      title="Developers"
      subtitle="Connect your business to MyCliq Pay with APIs and developer tools."
      badge={<ComingSoonBadge/>}
    />

    <section className="flex flex-col justify-between gap-5 rounded-2xl bg-[#292929] p-6 text-white sm:flex-row sm:items-center sm:p-8">
      <div className="min-w-0">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F2FF] px-2.5 py-1 text-[9px] font-extrabold text-[#1367D8]"><Code2 size={12}/> Developer workspace</span>
        <h2 className="mt-3 text-2xl font-extrabold tracking-[-0.03em]">Build with MyCliq Pay</h2>
        <p className="mt-1 text-xs text-white/60">Everything you need to accept payments, verify customers, and create virtual accounts.</p>
      </div>
      <div className="flex w-fit shrink-0 items-center rounded-xl bg-black/20 p-1" aria-label="Environment">
        <button type="button" aria-pressed="true" disabled className="rounded-lg bg-white px-3 py-2 text-[10px] font-extrabold text-[#292929]">Test mode</button>
        <button type="button" aria-pressed="false" disabled className="rounded-lg px-3 py-2 text-[10px] font-extrabold text-white/50">Live mode</button>
      </div>
    </section>

    <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(300px,1fr)]">
      <section className="min-w-0 rounded-2xl border border-border bg-white p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h2 className="text-sm font-extrabold">API keys</h2><p className="mt-1 text-[10px] text-muted-foreground">Use these keys to authenticate your requests.</p></div>
          <ComingSoonBadge/>
        </div>
        <div className="mt-5 space-y-4">
          <div>
            <label className="text-[10px] font-bold text-muted-foreground">Public key</label>
            <div className="mt-1.5 flex min-w-0 items-center overflow-hidden rounded-lg border border-border bg-[#FAFAFA]">
              <span className="min-w-0 flex-1 truncate px-3 py-3 text-[10px] text-muted-foreground">Your test public key will appear here</span>
              <button type="button" disabled className="flex shrink-0 items-center gap-1.5 border-l border-border bg-white px-3 py-3 text-[10px] font-bold text-muted-foreground"><Copy size={13}/> Copy</button>
            </div>
          </div>
          <div>
            <label className="text-[10px] font-bold text-muted-foreground">Secret key</label>
            <div className="mt-1.5 flex min-w-0 items-center overflow-hidden rounded-lg border border-border bg-[#FAFAFA]">
              <span className="min-w-0 flex-1 truncate px-3 py-3 text-[10px] tracking-[.14em] text-muted-foreground">••••••••••••••••••••••</span>
              <button type="button" disabled className="flex shrink-0 items-center gap-1.5 border-l border-border bg-white px-3 py-3 text-[10px] font-bold text-muted-foreground"><Eye size={13}/> Reveal</button>
            </div>
          </div>
        </div>
        <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-[#FFF7DF] p-3.5 text-[#8F5F00]">
          <ShieldCheck size={15} className="mt-0.5 shrink-0"/>
          <div><p className="text-[10px] font-extrabold">Keep your secret key secure</p><p className="mt-0.5 text-[9px] leading-4 text-[#8F5F00]/80">Never expose a secret key in browser or client-side code. Key generation will be available soon.</p></div>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-white p-5 md:p-6">
        <div className="flex items-start justify-between gap-3">
          <div><h2 className="text-sm font-extrabold">Quick start</h2><p className="mt-1 text-[10px] text-muted-foreground">Make your first request in minutes.</p></div>
          <BookOpen size={16} className="text-brand"/>
        </div>
        <ol className="mt-5 space-y-4">
          {steps.map((step, index) => <li key={step.title} className="flex gap-3">
            <span className="relative grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#FFF1E4] text-[10px] font-extrabold text-brand">
              {index + 1}
              {index < steps.length - 1 && <span aria-hidden="true" className="absolute left-1/2 top-6 h-5 w-px -translate-x-1/2 bg-[#FFD5B0]"/>}
            </span>
            <div className="min-w-0 pb-1"><p className="text-[10px] font-extrabold">{step.title}</p><p className="mt-1 text-[9px] leading-4 text-muted-foreground">{step.description}</p></div>
          </li>)}
        </ol>
        <button type="button" disabled className="mt-4 inline-flex items-center gap-1.5 text-[10px] font-extrabold text-brand opacity-60">Read the API documentation <ArrowRight size={13}/></button>
      </section>
    </div>

    <section className="rounded-2xl border border-border bg-white p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="text-sm font-extrabold">Products and services</h2><p className="mt-1 text-[10px] text-muted-foreground">Enable only the capabilities your business needs.</p></div>
        <span className="text-[10px] font-semibold text-muted-foreground">Not available yet</span>
      </div>
      <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
        {products.map(({ icon: Icon, title, description }) => <article key={title} className="flex min-h-[168px] flex-col rounded-xl border border-border bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#FFF1E4] text-brand"><Icon size={16}/></span>
            <DisabledSwitch label={`${title} coming soon`}/>
          </div>
          <h3 className="mt-4 text-xs font-extrabold">{title}</h3>
          <p className="mt-1 text-[10px] leading-4 text-muted-foreground">{description}</p>
          <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3">
            <span className="text-[9px] text-muted-foreground">Setup details coming soon</span>
            <span className="rounded-full bg-[#F3F4F5] px-2 py-1 text-[9px] font-extrabold text-muted-foreground">Coming soon</span>
          </div>
        </article>)}
      </div>
    </section>

    <p className="flex items-center gap-1.5 text-[10px] text-muted-foreground"><Clock3 size={12}/> Developer tools are in progress. Your keys and service settings will be available when this workspace launches.</p>
  </KitPage>
}
