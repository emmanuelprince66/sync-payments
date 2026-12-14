import { Sparkles } from 'lucide-react'
import { Outlet } from 'react-router'
import { useCreatorProfile } from '@/api/creator'
import { KitEmpty } from '@/components/ui/KitExtras'
import { KitPage, KitPageHeader } from '@/components/ui/KitPage'
import { ApiError } from '@/lib/api-client'

/**
 * Create & sell always uses the real creator API. Where the server doesn't have it yet (it answers the
 * creator routes with its plain "Not Found" page, not JSON), show "coming soon" instead of broken screens.
 * A creator who simply has no profile yet gets a JSON 404 and goes straight in.
 */
export function CreatorGate() {
  const profile = useCreatorProfile()
  const missing = profile.error instanceof ApiError && profile.error.status === 404 && typeof profile.error.data === 'string'
  if (!missing) return <Outlet/>
  return <KitPage>
    <KitPageHeader title="Create & sell" subtitle="Sell e-books and courses with your own sales page."/>
    <section className="rounded-2xl border border-border bg-white">
      <KitEmpty icon={<Sparkles size={18}/>} title="Create & sell is coming soon" note="We’re switching it on for your account. Check back shortly; nothing you need to do."/>
    </section>
  </KitPage>
}
