// Hidden for now (restore with their nav items below): FileCheck2 (Reconciliation), Send (Payments), HandCoins (Pay later),
// GitBranch (Branches), Store (Storefront).
import { BookOpen, Code2, Contact, CreditCard, FileText, Landmark, LayoutDashboard, Megaphone, MonitorSmartphone, ReceiptText, ShieldCheck, Sparkles, TrendingUp, type LucideIcon } from 'lucide-react'
import { paths } from '@/routes/paths'

export type NavId = 'overview' | 'transactions' | 'payments' | 'branches' | 'expenses' | 'invoices' | 'reconciliation' | 'terminals' | 'accounts' | 'developers' | 'payroll' | 'compliance' | 'customers' | 'campaigns' | 'storefront' | 'bnpl' | 'creatorHome' | 'creatorProducts' | 'affiliateHub'

export const navItems: { id: NavId; label: string; icon: LucideIcon; to: string }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, to: paths.overview },
  { id: 'transactions', label: 'Transactions', icon: ReceiptText, to: paths.transactions },
  // Payments is hidden from the sidebar; its route stays because Accounts links to it ("Transfer" on an account).
  // { id: 'payments', label: 'Payments', icon: Send, to: paths.payments },
  // Branches is switched off for now (route redirects to Overview, page loader commented out); restore all three together.
  // { id: 'branches', label: 'Branches', icon: GitBranch, to: paths.branches },
  { id: 'expenses', label: 'Expenses', icon: CreditCard, to: paths.expenses },
  { id: 'invoices', label: 'Invoices', icon: FileText, to: paths.invoices },
  // "Manage customers": one sidebar link; the page has Customers and Campaigns tabs.
  { id: 'customers', label: 'Manage customers', icon: Contact, to: paths.customers },
  { id: 'campaigns', label: 'Campaigns', icon: Megaphone, to: paths.campaigns },
  // Reconciliation is switched off for now (route and page are commented out too).
  // { id: 'reconciliation', label: 'Reconciliation', icon: FileCheck2, to: paths.reconciliation },
  // Terminals sits under Settings in the sidebar.
  { id: 'terminals', label: 'Terminals', icon: MonitorSmartphone, to: paths.terminals },
  { id: 'accounts', label: 'Accounts', icon: Landmark, to: paths.accounts },
  { id: 'developers', label: 'Developers', icon: Code2, to: paths.developers },
  // Storefront is switched off for now (route redirects to Overview, page loader commented out); restore all three together.
  // { id: 'storefront', label: 'Storefront', icon: Store, to: paths.storefront },
  // Pay later is switched off for now (route is commented out too).
  // { id: 'bnpl', label: 'Pay later', icon: HandCoins, to: paths.bnpl },
  // Payroll is switched off for now; restore with its route and page loader.
  // { id: 'payroll', label: 'Payroll', icon: UsersRound, to: paths.payroll },
  { id: 'compliance', label: 'Compliance', icon: ShieldCheck, to: paths.compliance },
]

/** The sidebar's "Create & sell" section (sample data until the backend exists). Audience isn't here: Campaigns covers it. */
export const createSellItems: { id: NavId; label: string; icon: LucideIcon; to: string }[] = [
  { id: 'creatorHome', label: 'Creator home', icon: Sparkles, to: paths.creatorHome },
  { id: 'creatorProducts', label: 'Products & courses', icon: BookOpen, to: paths.creatorProducts },
  { id: 'affiliateHub', label: 'Affiliate hub', icon: TrendingUp, to: paths.affiliateHub },
]
