import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { entryTypeLabel, useBudgets, useCategorySpend, useExpensePermissions, useExpenses, useExpenseSettings, useExpenseTransactions, useSpendByUser, type EntryFilter, type Expense } from '@/api/expenses'
import { useWalletAccount } from '@/api/transactions'
import { fromExpense } from '../approval-items'
import { useApprovalDecision } from './useApprovalDecision'
import { downloadCsv } from '@/features/transactions/format'
import { useDateRangeFilter } from '@/hooks/useDateRangeFilter'
import { useDebounce } from '@/hooks/useDebounce'
import { useDisclosure } from '@/hooks/useDisclosure'
import { useFormatMoney } from '@/hooks/useFormatMoney'
import { isoDay } from '@/lib/format'
import { paths } from '@/routes/paths'
import { isReloading } from '@/lib/query-state'

export type ExpenseDraft = { merchant: string; amount: number; note?: string }

const PENDING = ['PENDING_APPROVAL', 'PENDING_OWNER_APPROVAL', 'PENDING']
const sum = (rows: Expense[]) => rows.reduce((total, row) => total + row.amount, 0)

const PALETTE = ['#FF7F00', '#1367D8', '#1E854A', '#A97500', '#E52929', '#6D7176']

/** Everything the Expenses screen shows and does. */
export function useExpensesPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const money = useFormatMoney()
  const permissions = useExpensePermissions()
  const decision = useApprovalDecision()

  // A draft from Invoices opens the form once; clearing history state keeps a refresh from reopening it.
  const [draft, setDraft] = useState<ExpenseDraft | null>(() => (location.state as { draft?: ExpenseDraft } | null)?.draft ?? null)
  const [formOpen, setFormOpen] = useState(Boolean(draft))
  useEffect(() => {
    if ((location.state as { draft?: ExpenseDraft } | null)?.draft) navigate({ pathname: location.pathname, search: location.search }, { replace: true, state: null })
  }, [location.state, location.pathname, location.search, navigate])

  const [editing, setEditing] = useState<Expense | null>(null)
  const [viewing, setViewing] = useState<Expense | null>(null)
  const [justApprovedId, setJustApprovedId] = useState('')
  const audit = useDisclosure()
  const filterModal = useDisclosure()
  const categoriesModal = useDisclosure()

  const [searchInput, setSearchInput] = useState('')
  const search = useDebounce(searchInput, 500)
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')
  const [entryType, setEntryType] = useState<EntryFilter>('ALL')
  const [page, setPage] = useState(1)
  const dates = useDateRangeFilter({ onChange: () => setPage(1) })

  const list = useExpenses({ page, search, category, status, entryType, startDate: dates.startDate, endDate: dates.endDate })
  const transactions = useExpenseTransactions()
  const budgets = useBudgets()
  const categorySpend = useCategorySpend()
  const settings = useExpenseSettings()
  const spendByUser = useSpendByUser()

  const now = new Date()
  const monthStart = isoDay(new Date(now.getFullYear(), now.getMonth(), 1))
  const monthWallet = useWalletAccount({ page: 1, search: '', filter: 'ALL', startDate: monthStart, endDate: isoDay(now), limit: 1 })

  const stat = useMemo(() => {
    const rows = transactions.data ?? []
    const awaiting = rows.filter(row => PENDING.includes(row.status))
    const approved = rows.filter(row => row.status === 'APPROVED')
    const rejected = rows.filter(row => row.status === 'REJECTED')
    return { awaiting, approved, rejected }
  }, [transactions.data])

  // EXPENSE entries only (budgets and profit); purchases are their own card, transfers count toward neither.
  const spent = list.data?.summary.spentThisMonth ?? 0
  const purchased = list.data?.summary.purchasedThisMonth ?? 0
  const monthlyBudget = (budgets.data ?? []).reduce((total, budget) => total + budget.monthly, 0)
  const budgetPercent = monthlyBudget ? Math.min(Math.round((spent / monthlyBudget) * 100), 100) : 0
  const income = monthWallet.data?.inflow ?? 0
  const incomePercent = income ? Math.min(Math.round((Math.max(income - spent, 0) / income) * 100), 100) : 0
  const month = now.toLocaleDateString('en-US', { month: 'long' })

  const categories = useMemo(() => {
    const rows = [...(categorySpend.data ?? [])].sort((a, b) => b.spent - a.spent)
    const total = rows.reduce((value, row) => value + row.spent, 0)
    return rows.map((row, index) => ({ ...row, percent: total ? Math.round((row.spent / total) * 100) : 0, color: PALETTE[index % PALETTE.length], spentLabel: money(row.spent) }))
  }, [categorySpend.data, money])

  // spent / pct_used come with each budget from the backend.
  const budgetRows = useMemo(() => (budgets.data ?? []).slice(0, 4).map(budget => {
    const percent = Math.round(budget.pctUsed)
    return { id: budget.id, categoryId: budget.categoryId, label: budget.categoryName, amount: `${money(budget.spent)} of ${money(budget.total)}`, percent: Math.min(percent, 100), over: percent >= 100 }
  }), [budgets.data, money])

  const pendingRow = stat.awaiting.find(row => row.canApprove) ?? null
  const justApproved = justApprovedId ? (transactions.data ?? []).find(row => row.id === justApprovedId) ?? null : null
  const inline = pendingRow ?? justApproved

  const closeForm = () => { setFormOpen(false); setEditing(null); setDraft(null) }

  return {
    loading: isReloading(list),
    statsLoading: (list.isLoading && !list.data) || transactions.isLoading,
    permissions,
    stats: {
      month: money(spent),
      monthNote: monthlyBudget ? `${budgetPercent}% of monthly budget` : 'No budget set yet',
      purchases: money(purchased),
      purchasesNote: 'Stock and raw materials',
      awaiting: money(sum(stat.awaiting)),
      awaitingNote: `${stat.awaiting.length} ${stat.awaiting.length === 1 ? 'request needs' : 'requests need'} review`,
      approved: money(sum(stat.approved)),
      approvedNote: `${stat.approved.length} approved`,
      savings: money(sum(stat.rejected)),
      savingsNote: `${stat.rejected.length} blocked by approvers`,
    },
    position: { month, value: money(income - spent), income: money(income), expenses: money(spent), percent: incomePercent, loading: monthWallet.isLoading },
    categories,
    categoriesLoading: categorySpend.isLoading,
    budget: { month, percent: budgetPercent, spent: money(spent), limit: monthlyBudget ? `${money(monthlyBudget)} limit` : 'No limit set', rows: budgetRows, loading: budgets.isLoading },
    spendByUser: (spendByUser.data ?? []).slice(0, 4).map(row => ({ id: row.id, name: row.name, total: money(row.total) })),
    policy: settings.data
      ? `${settings.data.requireApprovalForAll ? 'Every transfer needs an approver.' : 'Transfers under your limits go straight out.'} ${Number(settings.data.maxPerTransaction) > 0 ? `Up to ${money(Number(settings.data.maxPerTransaction))} per transaction.` : 'No per-transaction limit.'}`
      : 'Loading your approval policy…',

    inline: inline && {
      expense: inline,
      approved: inline.status === 'APPROVED',
      amount: money(inline.amount),
    },
    approveInline: () => {
      if (!pendingRow) return
      setJustApprovedId(pendingRow.id)
      decision.open(fromExpense(pendingRow))
    },
    audit,

    filters: {
      searchInput,
      setSearch: (value: string) => { setSearchInput(value); setPage(1) },
      category,
      setCategory: (value: string) => { setCategory(value); setPage(1) },
      status,
      setStatus: (value: string) => { setStatus(value); setPage(1) },
      entryType,
      setEntryType: (value: EntryFilter) => { setEntryType(value); setPage(1) },
      dateRange: dates.range,
      setDateRange: dates.setRange,
      active: Boolean(category || status),
      clear: () => { setCategory(''); setStatus(''); setPage(1) },
    },
    filterModal,
    categoryOptions: categorySpend.data ?? [],
    rows: list.data?.rows ?? [],
    pagination: { page, pages: list.data?.pages ?? 1, setPage },
    money,

    decision,
    form: {
      open: formOpen || Boolean(editing),
      editing,
      draft,
      start: () => { setEditing(null); setDraft(null); setFormOpen(true) },
      close: closeForm,
      done: (message: string) => { toast.success(message); closeForm() },
    },
    viewing,
    view: setViewing,
    closeView: () => setViewing(null),
    edit: (expense: Expense) => { setViewing(null); setEditing(expense) },
    /** A pending logged expense is signed off with a PIN or rejected with a reason (sink: TransactionDetailsModal). */
    review: (expense: Expense) => { setViewing(null); decision.open(fromExpense(expense)) },
    categoriesModal,

    createInvoice: (expense: Expense) => navigate(paths.invoiceNew, { state: { draft: { client: '', amount: expense.amount, note: `Reimbursement for ${expense.name} · ${expense.reference}` } } }),
    exportCsv: () => {
      const rows = list.data?.rows ?? []
      if (!rows.length) { toast.info('There is nothing to export for these filters.'); return }
      downloadCsv('expenses', [['Reference', 'Type', 'Merchant', 'Category', 'Owner', 'Date', 'Status', 'Amount', 'Note'], ...rows.map(row => [row.reference, entryTypeLabel(row.entryType), row.name, row.category, row.owner, row.date, row.status, row.amount, row.note])])
    },
  }
}

export type ExpensesModel = ReturnType<typeof useExpensesPage>
