import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useCategoryDetail, useCategorySpend, useExpensePermissions, type Expense } from '@/api/expenses'
import { useDateRangeFilter } from '@/hooks/useDateRangeFilter'
import { useDebounce } from '@/hooks/useDebounce'
import { useDisclosure } from '@/hooks/useDisclosure'
import { useFormatMoney } from '@/hooks/useFormatMoney'
import { isoDay } from '@/lib/format'
import { paths } from '@/routes/paths'
import { NEAR_LIMIT, type BudgetHealth, type BudgetRow } from './useBudgetsTab'
import { isReloading } from '@/lib/query-state'

/**
 * One expense category (sink: expenses/categories/[categoryId]): its budget, what is spent and left, and every entry
 * recorded in it. The figures are this year's, so the list opens on this year too and adds up to them.
 */
export function useExpenseCategory(categoryId: string) {
  const navigate = useNavigate()
  const location = useLocation()
  const money = useFormatMoney()
  const { isOwner, canLog } = useExpensePermissions()
  const [searchInput, setSearchInput] = useState('')
  const search = useDebounce(searchInput, 500)
  const [page, setPage] = useState(1)
  const dates = useDateRangeFilter({ onChange: () => setPage(1) })
  const budgetModal = useDisclosure()
  const [viewing, setViewing] = useState<Expense | null>(null)

  const now = new Date()
  const detail = useCategoryDetail(categoryId, { page, search, startDate: dates.startDate || isoDay(new Date(now.getFullYear(), 0, 1)), endDate: dates.endDate || isoDay(now) })
  // The list on the Expenses page already knows the name: no "Loading…" title on the way in.
  const known = useCategorySpend().data?.find(row => row.id === categoryId)
  const data = detail.data
  const budget = data?.budget ?? null
  const percent = budget ? Math.round(budget.pctUsed) : 0
  const health: BudgetHealth = percent >= 100 ? 'over' : percent >= NEAR_LIMIT ? 'near' : 'ok'
  const row: BudgetRow | null = budget && { ...budget, percent, health }

  return {
    name: data?.name || known?.name || 'Category',
    year: budget?.year || now.getFullYear(),
    loading: detail.isLoading,
    /** The list alone: the figures above it are the year's and don't change with the filters. */
    rowsLoading: isReloading(detail),
    refreshing: detail.isFetching && !isReloading(detail),
    error: detail.isError ? detail.error.message : '',
    retry: () => { void detail.refetch() },
    money,
    stats: {
      spent: money(data?.spent ?? 0),
      spentNote: `${data?.count ?? 0} ${data?.count === 1 ? 'expense' : 'expenses'} this year`,
      purchased: money(data?.purchased ?? 0),
      purchaseCount: data?.purchaseCount ?? 0,
      budget: budget ? money(budget.total) : 'Not set',
      budgetNote: budget ? `${budget.months}-month plan, ${budget.year}` : 'No limit on this category',
      remaining: budget ? money(budget.remaining) : '—',
      remainingNote: budget ? (budget.remaining < 0 ? 'Over budget' : 'Left to spend') : 'Set a budget to track this',
      monthly: budget ? money(budget.monthly) : '—',
      monthlyNote: budget ? 'Budget spread over the plan' : 'Set a budget to see this',
    },
    budget: row,
    usedLabel: budget ? `${money(budget.spent)} of ${money(budget.total)} over ${budget.months} ${budget.months === 1 ? 'month' : 'months'}` : '',
    overBy: budget && budget.remaining < 0 ? money(-budget.remaining) : '',
    canManageBudget: isOwner || canLog,
    budgetModal,
    rows: data?.rows ?? [],
    total: data?.total ?? 0,
    pagination: { page, pages: data?.pages ?? 1, setPage },
    filters: {
      searchInput,
      setSearch: (value: string) => { setSearchInput(value); setPage(1) },
      range: dates.range,
      setRange: dates.setRange,
      active: Boolean(searchInput || dates.range),
      clear: () => { setSearchInput(''); dates.setRange(undefined) },
    },
    viewing,
    view: setViewing,
    closeView: () => setViewing(null),
    /** Back to where they came from (Expenses or its Budgets tab); a shared link goes to Expenses. */
    back: () => { if (location.key !== 'default') void navigate(-1); else void navigate(paths.expenses) },
  }
}
