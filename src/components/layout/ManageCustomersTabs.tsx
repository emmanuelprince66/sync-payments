import { Contact, Megaphone } from 'lucide-react'
import { NavLink } from 'react-router'
import { usePermissions } from '@/hooks/usePermissions'
import { cn } from '@/lib/cn'
import { paths } from '@/routes/paths'

const TABS = [
  { to: paths.customers, label: 'Customers', icon: Contact },
  { to: paths.campaigns, label: 'Campaigns', icon: Megaphone },
] as const

/** "Manage customers" in the sidebar opens these two pages; this switches between them. */
export function ManageCustomersTabs() {
  const { canOpen } = usePermissions()
  const tabs = TABS.filter(tab => canOpen(tab.to))
  if (tabs.length < 2) return null

  return <nav aria-label="Manage customers" className="inline-flex w-full gap-1 self-start rounded-xl border border-border bg-[#F3F3F3] p-1 sm:w-auto">
    {tabs.map(({ to, label, icon: Icon }) => <NavLink
      key={to}
      to={to}
      end={to === paths.customers}
      className={({ isActive }) => cn(
        'flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-extrabold transition-colors sm:flex-none',
        isActive ? 'bg-white text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
      )}
    >
      <Icon size={15}/>{label}
    </NavLink>)}
  </nav>
}
