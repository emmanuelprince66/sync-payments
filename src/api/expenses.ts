import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest, mockDelay } from '@/lib/api-client'
import { isoDay } from '@/lib/format'
import { idempotencyHeader } from '@/lib/idempotency'
import { expenseTransferFees } from '@/lib/transfer-fees'
import { usePermissions } from '@/hooks/usePermissions'
import { useAuthStore } from '@/stores/auth-store'
import { useCurrentBusinessId } from './business'
import { asRecord, at, isLive, listFrom, num, str } from './http'
import { queryKeys } from './query-keys'

/**
 * Expenses, budgets and approval governance, same endpoints as sink-inventory (hooks/useExpensesHook,
 * useExpenseAccountsHook, api/expenses/*, types/expense-governance):
 *  GET/POST     expenses/business/{id}/                 list (results.{data,total_expenses,total_purchases,summary}) / log one
 *                                                       entry or a bulk { entry_type, date, note, items: [{ name, category_id, amount }] }
 *  GET/PATCH/DELETE expenses/{id}/                      PATCH also reclassifies (entry_type and/or category_id)
 *  POST         expenses/{id}/approve/ { pin }          signing off a LOGGED expense: nothing is disbursed
 *  POST         expenses/{id}/reject/  { rejection_reason }
 *  GET          expenses/business/{id}/budgets/?year=   { year, data: [{ id, category_id, category_name, year, total_budget_amount,
 *                                                        duration_months, monthly_allocated_amount, spent, remaining, pct_used }] }
 *  POST         expenses/business/{id}/budgets/         { category_id, year, total_budget_amount, duration_months }
 *  PATCH/DELETE expenses/business/{id}/budgets/{budget_id}/   (there is no GET for one budget)
 *  GET          expenses/business/{id}/categories/      spent + budget per category
 *  GET          expenses/business/{id}/categories/{category_id}/?search=&page=&limit=&start_date=&end_date=
 *                                                       results: { summary: { category_name, year, spent, transaction_count, purchased, purchase_count,
 *                                                       budget: { id, year, total_budget_amount, duration_months, monthly_allocated_amount } | null,
 *                                                       remaining, pct_used }, transactions: [...] }. Without dates it answers for TODAY only.
 *  GET          expenses/business/{id}/transactions/    logged expenses and transfers together
 *  GET          expenses/business/{id}/recent-activity/
 *  GET          expenses/business/{id}/spend-by-user/
 *  GET          expenses/transfers/{id}/                payout requests, each with charges, stamp_duty, total_debit (decimal strings)
 *  POST         expenses/transfers/initiate/{id}/       { business_id, entry_type, amount, account_number, bank_code, category_id?, narration?, pin }
 *                                                       or a split payout: items: [{ category_id, amount, name }] (one bank transfer, one fee)
 *
 * Every entry has an entry_type: EXPENSE (operating cost: Expense card, budgets, P&L), PURCHASE (stock / raw
 * materials: Purchase card only) or TRANSFER (moving money between accounts: no card, budget or P&L; no category needed).
 * List endpoints take ?entry_type=EXPENSE|PURCHASE|TRANSFER|ALL.
 *  POST         expenses/transfers/{id}/approve/ { pin } dispatches the payout
 *  POST         expenses/transfers/{id}/reject/  { rejection_reason }
 *  GET/PATCH    expenses/settings/{id}/                 limits and approval policy (owner and admins write)
 *  GET          business/list_attendants/{id}/          the team, for approval rights
 *  GET/PATCH    business/attendant_permissions/{attendant_id}/  one person's expense rights and caps (owner and admins write)
 */

export const EXPENSES_PAGE_SIZE = 20

// ─── Entry types ────────────────────────────────────────────────────────────

export type EntryType = 'EXPENSE' | 'PURCHASE' | 'TRANSFER'
export type EntryFilter = EntryType | 'ALL'

export const ENTRY_TYPES: readonly { value: EntryType; label: string; hint: string }[] = [
  { value: 'EXPENSE', label: 'Expense', hint: 'Running costs: fuel, rent, utilities, salaries. Counts toward budgets and profit.' },
  { value: 'PURCHASE', label: 'Purchase', hint: 'Stock or raw materials. Tracked on the Purchases card, not as an expense.' },
  { value: 'TRANSFER', label: 'Transfer', hint: 'Moving money between accounts. Not an expense; a category is optional.' },
]

export const entryTypeLabel = (type: EntryType) => ENTRY_TYPES.find(item => item.value === type)?.label ?? 'Expense'

/** Older rows come without entry_type: they are expenses. */
export const entryTypeOf = (value: unknown): EntryType => {
  const type = str(value).toUpperCase()
  return type === 'PURCHASE' || type === 'TRANSFER' ? type : 'EXPENSE'
}

// ─── Permissions (sink: useExpensePermissions) ──────────────────────────────

const capOf = (value: unknown, isOwner: boolean) => {
  if (isOwner || value === null || value === undefined || value === '') return null
  const amount = Number(value)
  return Number.isFinite(amount) && amount > 0 ? amount : null
}

/** Roles that run the business with the owner (sink's isAdminLike: MANAGER counts as ADMIN-ATTENDANT). */
export const ADMIN_ROLES: readonly string[] = ['OWNER', 'ADMIN-ATTENDANT', 'MANAGER']

/**
 * sink's useExpensePermissions: canLog = can_log_expenses, canTransfer = can_initiate_expense_transfer,
 * canApprove = can_approve_expenses or an accountant (by role), plus the personal ceilings (owners uncapped).
 * Each goes through sink's checks (lib/access-map.ts): the checklist when the login has one, else the flag,
 * else (no permissions at all) the role rule. `canEditSettings` may change expense settings and rules
 * (expenses:manage); `isAdmin` may change the team's approval rights (staff:manage_roles).
 */
export const useExpensePermissions = () => {
  const user = useAuthStore(state => state.user)
  const { isOwner, canLogExpenses, canTransferExpenses, canApproveExpenses, canManageExpenseRules, canManageExpenseSettings } = usePermissions()
  const permissions = (user?.permissions ?? {}) as Record<string, unknown>
  return {
    canLog: canLogExpenses,
    canTransfer: canTransferExpenses,
    canApprove: canApproveExpenses,
    isOwner,
    isAdmin: canManageExpenseRules,
    canEditSettings: canManageExpenseSettings,
    transferCap: capOf(permissions.max_expense_transfer_amount, isOwner),
    approvalCap: capOf(permissions.max_expense_approval_amount, isOwner),
  }
}

/** A real boolean from the backend: true only while the item is PENDING_APPROVAL / PENDING_OWNER_APPROVAL and this user may decide it. */
const canCurrentUserApprove = (value: unknown) => value === true

/** Decimal-string fee fields are only trusted when the response actually carried them. */
const present = (value: unknown) => value !== undefined && value !== null && value !== ''

/** A category/user may arrive as a plain string or as an object with a name. */
const refLabel = (value: unknown) => str(value) || str(asRecord(value).name) || str(asRecord(value).fullname)
const refId = (value: unknown) => str(asRecord(value).id)

/** sink's unwrapPaginated: the expense endpoints each nest their rows differently. */
const paginated = (raw: unknown, limit: number) => {
  const rows = listFrom(raw, ['results', 'results.data', 'results.transactions', 'results.activities', 'data', 'data.data', 'transactions', 'table', 'table.results'])
  const total = num(at(raw, 'total')) || num(at(raw, 'count')) || num(at(raw, 'results.summary.result_count')) || rows.length
  return { rows, total, pages: Math.max(num(at(raw, 'pages')) || Math.ceil(total / limit), 1) }
}

// ─── Types ──────────────────────────────────────────────────────────────────

export type Expense = {
  id: string
  entryType: EntryType
  reference: string
  name: string
  category: string
  categoryId: string
  amount: number
  date: string
  note: string
  status: string
  owner: string
  approvedBy: string
  rejectedBy: string
  rejectionReason: string
  canApprove: boolean
  createdAt: string
}

export type ExpenseSummary = { spentThisMonth: number; purchasedThisMonth: number; accountBalance: number; bankName: string; accountNumber: string }
export type ExpensesPageData = { rows: Expense[]; total: number; pages: number; totalExpenses: number; totalPurchases: number; summary: ExpenseSummary }
export type ExpenseQuery = { page: number; search: string; category: string; status: string; startDate: string; endDate: string; entryType?: EntryFilter; limit?: number }
/** One line of a logged entry. categoryId may be '' only for a TRANSFER. */
export type ExpenseLine = { name: string; categoryId: string; amount: number }
export type ExpenseInput = { entryType: EntryType; name: string; categoryId: string; amount: number; date: string; note?: string }
/** Several lines logged at once, sharing a type, date and note. */
export type ExpenseBatchInput = { entryType: EntryType; date: string; note?: string; items: ExpenseLine[] }

/** One category budget, with spend worked out by the backend. Joined to categories by categoryId. */
export type Budget = { id: string; categoryId: string; categoryName: string; year: number; total: number; months: number; monthly: number; spent: number; remaining: number; pctUsed: number; createdAt?: string }
export type BudgetInput = { categoryId: string; year: number; total: number; months: number }
/** spent/count are EXPENSE entries (the budget maths); purchased/purchaseCount are PURCHASE entries. */
export type CategorySpend = { id: string; name: string; spent: number; count: number; purchased: number; purchaseCount: number; budget: number }
export type ActivityRow = { id: string; name: string; category: string; by: string; amount: number; status: string; createdAt: string }
export type UserSpend = { id: string; name: string; total: number }
export type ExpenseSettings = { maxPerTransaction: string; dailyTransferLimit: string; dailyTransactionLimit: number; requireApprovalForAll: boolean }

/** One category's share of a split payout. */
export type TransferItem = { id: string; categoryId: string; category: string; name: string; amount: number; note: string }

export type ExpenseTransfer = {
  id: string
  entryType: EntryType
  /** A split payout's lines; empty for a single-category payout. */
  items: TransferItem[]
  reference: string
  amount: number
  /** From the API (decimal strings): bank charge, stamp duty and what actually leaves the account. */
  charges: number
  stampDuty: number
  totalDebit: number
  /** Whether the response carried the fee breakdown at all. */
  hasFees: boolean
  category: string
  beneficiaryName: string
  beneficiaryAccount: string
  beneficiaryBank: string
  narration: string
  status: string
  initiatedBy: string
  initiatedByName: string
  approvedByName: string
  approvedAt: string
  rejectedByName: string
  rejectedAt: string
  rejectionReason: string
  canApprove: boolean
  createdAt: string
}

/** A staff member as business/list_attendants/{business_id}/ lists them. */
export type TeamMember = { id: string; name: string; role: string; email: string }

/**
 * One staff member's expense rights (sink: AttendantPermissions, business/attendant_permissions/{id}/).
 * Caps are decimal strings; '' (sent as null) means no personal cap, so the business ceiling governs.
 */
export type ApprovalRights = {
  role: string
  canLog: boolean
  canInitiate: boolean
  canApprove: boolean
  maxTransfer: string
  dailyTransfer: string
  dailyCount: string
  maxApproval: string
}

// ─── Mappers ────────────────────────────────────────────────────────────────

const mapExpense = (value: unknown): Expense => {
  const row = asRecord(value)
  return {
    id: str(row.id),
    entryType: entryTypeOf(row.entry_type),
    reference: str(row.reference) || str(row.payment_reference) || str(row.id).slice(0, 8),
    name: str(row.name),
    category: refLabel(row.category),
    categoryId: refId(row.category) || str(row.category_id),
    amount: num(row.amount),
    date: str(row.date),
    note: str(row.note),
    status: str(row.status).toUpperCase(),
    owner: refLabel(row.added_by) || refLabel(row.initiated_by_name) || str(row.initiated_by_name),
    approvedBy: str(row.approved_by_name),
    rejectedBy: str(row.rejected_by_name),
    rejectionReason: str(row.rejection_reason),
    canApprove: canCurrentUserApprove(row.can_current_user_approve),
    createdAt: str(row.created_at),
  }
}

const mapBudget = (value: unknown): Budget => {
  const row = asRecord(value)
  // total_budget_amount / monthly_allocated_amount are the real figures; the *_formatted siblings aren't.
  return {
    id: str(row.id), categoryId: str(row.category_id), categoryName: str(row.category_name), year: num(row.year),
    total: num(row.total_budget_amount), months: num(row.duration_months), monthly: num(row.monthly_allocated_amount),
    spent: num(row.spent), remaining: num(row.remaining), pctUsed: num(row.pct_used), createdAt: str(row.created_at),
  }
}

const mapCategorySpend = (value: unknown): CategorySpend => {
  const row = asRecord(value)
  return { id: str(row.category_id) || str(row.id), name: str(row.category_name) || str(row.name), spent: num(row.spent), count: num(row.transaction_count), purchased: num(row.purchased), purchaseCount: num(row.purchase_count), budget: num(asRecord(row.budget).total_budget_amount) || num(row.budget) }
}

const mapTransferItem = (value: unknown): TransferItem => {
  const row = asRecord(value)
  return { id: str(row.id), categoryId: refId(row.category) || str(row.category), category: str(row.category_name) || refLabel(row.category), name: str(row.name), amount: num(row.amount), note: str(row.note) }
}

const mapTransfer = (value: unknown): ExpenseTransfer => {
  const row = asRecord(value)
  return {
    id: str(row.id),
    entryType: entryTypeOf(row.entry_type),
    items: Array.isArray(row.items) ? row.items.map(mapTransferItem) : [],
    reference: str(row.payment_reference) || str(row.id).slice(0, 8),
    amount: num(row.amount),
    charges: num(row.charges),
    stampDuty: num(row.stamp_duty),
    totalDebit: num(row.total_debit),
    hasFees: present(row.total_debit),
    category: str(row.category_name),
    beneficiaryName: str(row.beneficiary_account_name),
    beneficiaryAccount: str(row.beneficiary_account_number),
    beneficiaryBank: str(row.beneficiary_bank_name),
    narration: str(row.narration),
    status: str(row.status).toUpperCase(),
    initiatedBy: str(row.initiated_by),
    initiatedByName: str(row.initiated_by_name),
    approvedByName: str(row.approved_by_name),
    approvedAt: str(row.approved_at),
    rejectedByName: str(row.rejected_by_name),
    rejectedAt: str(row.rejected_at),
    rejectionReason: str(row.rejection_reason),
    canApprove: canCurrentUserApprove(row.can_current_user_approve),
    createdAt: str(row.created_at),
  }
}

const mapTeamMember = (value: unknown): TeamMember => {
  const row = asRecord(value)
  const user = asRecord(row.user)
  const name = str(row.name) || [str(row.firstname) || str(user.firstname), str(row.lastname) || str(user.lastname)].filter(Boolean).join(' ') || str(row.fullname) || str(user.email) || str(row.email)
  return { id: str(row.id), name: name || 'Team member', role: str(row.role) || str(user.role), email: str(row.email) || str(user.email) }
}

/** The doc shows { role, permissions: {...} }, the OpenAPI schema a flat object: read whichever arrives (sink does the same). */
const mapRights = (value: unknown): ApprovalRights => {
  const root = asRecord(value)
  const payload = asRecord(root.data ?? root)
  const flags = asRecord(payload.permissions ?? payload)
  const amount = (input: unknown) => (input === null || input === undefined || input === '' ? '' : String(Number(input)))
  return {
    role: str(payload.role),
    canLog: flags.can_log_expenses === true,
    canInitiate: flags.can_initiate_expense_transfer === true,
    canApprove: flags.can_approve_expenses === true,
    maxTransfer: amount(flags.max_expense_transfer_amount),
    dailyTransfer: amount(flags.daily_expense_transfer_limit),
    dailyCount: flags.daily_expense_transaction_limit === null || flags.daily_expense_transaction_limit === undefined ? '' : String(flags.daily_expense_transaction_limit),
    maxApproval: amount(flags.max_expense_approval_amount),
  }
}

const mapSettings = (value: unknown): ExpenseSettings => {
  const root = asRecord(value)
  const row = asRecord(root.data ?? root)
  return { maxPerTransaction: str(row.max_amount_per_transaction), dailyTransferLimit: str(row.daily_transfer_limit), dailyTransactionLimit: num(row.daily_transaction_limit), requireApprovalForAll: row.require_approval_for_all === true }
}

// ─── Mock (VITE_AUTH_MODE=mock only): the design's sample rows ──────────────

/** Same ids as the mock categories in api/transactions, so budgets and filters line up in mock mode. */
const MOCK_CATEGORY_IDS: Record<string, string> = { Operations: 'cat-ops', Travel: 'cat-travel', Software: 'cat-software', Marketing: 'cat-marketing' }

const mockExpense = (id: string, name: string, category: string, owner: string, amount: number, status: string, days: number, canApprove = false): Expense => {
  const date = new Date(Date.now() - days * 86_400_000)
  return { id, entryType: 'EXPENSE', reference: id, name, category, categoryId: MOCK_CATEGORY_IDS[category] ?? `cat-${category.toLowerCase()}`, amount, date: date.toISOString().slice(0, 10), note: '', status, owner, approvedBy: status === 'APPROVED' ? 'Tobi Olosunde' : '', rejectedBy: '', rejectionReason: '', canApprove, createdAt: date.toISOString() }
}

const mockTransfer = (id: string, amount: number, category: string, beneficiaryName: string, beneficiaryBank: string, narration: string, status: string, initiatedByName: string, hoursAgo: number, extra: Partial<ExpenseTransfer> = {}): ExpenseTransfer => {
  const created = new Date(Date.now() - hoursAgo * 3_600_000).toISOString()
  const decided = new Date(Date.now() - (hoursAgo - 1) * 3_600_000).toISOString()
  return {
    id, entryType: 'EXPENSE', items: [], reference: id, amount, ...expenseTransferFees(amount), hasFees: true, category, beneficiaryName, beneficiaryAccount: '10288340' + id.slice(-2), beneficiaryBank, narration, status,
    initiatedBy: `u-${initiatedByName.split(' ')[0].toLowerCase()}`, initiatedByName,
    approvedByName: '', approvedAt: extra.approvedByName ? decided : '', rejectedByName: '', rejectedAt: extra.rejectedByName ? decided : '', rejectionReason: '',
    canApprove: false, createdAt: created, ...extra,
  }
}

const mockTeam: TeamMember[] = [
  { id: 'att-1', name: 'Tobi Olosunde', role: 'ACCOUNTANT', email: 'tobi@kemistore.com' },
  { id: 'att-2', name: 'David Cole', role: 'ADMIN-ATTENDANT', email: 'david@kemistore.com' },
  { id: 'att-3', name: 'Maya Chen', role: 'ATTENDANT', email: 'maya@kemistore.com' },
]

const mockRights: Record<string, ApprovalRights> = {
  'att-1': { role: 'ACCOUNTANT', canLog: true, canInitiate: true, canApprove: true, maxTransfer: '200000', dailyTransfer: '1000000', dailyCount: '10', maxApproval: '1000000' },
  'att-2': { role: 'ADMIN-ATTENDANT', canLog: true, canInitiate: true, canApprove: false, maxTransfer: '100000', dailyTransfer: '300000', dailyCount: '5', maxApproval: '' },
  'att-3': { role: 'ATTENDANT', canLog: true, canInitiate: false, canApprove: false, maxTransfer: '', dailyTransfer: '', dailyCount: '', maxApproval: '' },
}

const mock = {
  expenses: [
    mockExpense('EXP-2041', 'Delta Air Lines', 'Travel', 'Maya Chen', 126000, 'PENDING_APPROVAL', 0, true),
    mockExpense('EXP-2040', 'AWS', 'Software', 'David Cole', 84240, 'APPROVED', 1),
    mockExpense('EXP-2039', 'WeWork', 'Operations', 'Tobi Olosunde', 320000, 'APPROVED', 2),
    mockExpense('EXP-2038', 'Notion Labs', 'Software', 'Maya Chen', 18000, 'APPROVED', 2),
    { ...mockExpense('EXP-2036', 'Flour, 20 bags', 'Operations', 'Tobi Olosunde', 240000, 'APPROVED', 3), entryType: 'PURCHASE' as const },
    mockExpense('EXP-2037', 'Q3 campaign production', 'Marketing', 'David Cole', 680000, 'PENDING_APPROVAL', 0, true),
    mockExpense('EXP-2035', 'Duplicate courier claim', 'Operations', 'David Cole', 42000, 'REJECTED', 6),
  ] as Expense[],
  transfers: [
    mockTransfer('PAY-4821', 680000, 'Marketing', 'Atlas Print Co.', 'Zenith Bank', 'Q3 campaign print production', 'PENDING_APPROVAL', 'David Cole', 1, { canApprove: true }),
    mockTransfer('PAY-4818', 1450000, 'Operations', 'Lekki Fleet Services', 'GTBank', 'Delivery van servicing', 'PENDING_OWNER_APPROVAL', 'Maya Chen', 5, { canApprove: true }),
    mockTransfer('PAY-4806', 96000, 'Travel', 'Arik Air', 'First Bank', 'Abuja client visit', 'PENDING_APPROVAL', 'Tobi Olosunde', 20, { initiatedBy: 'me' }),
    mockTransfer('PAY-4790', 144000, 'Software', 'Figma Inc', 'Access Bank', 'Annual plan', 'SUCCESS', 'Maya Chen', 26, { approvedByName: 'Kemi Adeyemi' }),
    mockTransfer('PAY-4772', 42000, 'Operations', 'Swift Couriers', 'UBA', 'Duplicate courier claim', 'REJECTED', 'David Cole', 70, { rejectedByName: 'Kemi Adeyemi', rejectionReason: 'Already paid on PAY-4760.' }),
    mockTransfer('PAY-4751', 230000, 'Software', 'Cloudflare', 'Wema Bank', 'Annual CDN plan', 'FAILED', 'Maya Chen', 120, { approvedByName: 'Kemi Adeyemi' }),
  ] as ExpenseTransfer[],
  budgets: [
    { id: 'bud-1', categoryId: 'cat-ops', categoryName: 'Operations', year: new Date().getFullYear(), total: 2_800_000, months: 12, monthly: 233333 },
    { id: 'bud-2', categoryId: 'cat-travel', categoryName: 'Travel', year: new Date().getFullYear(), total: 120_000, months: 3, monthly: 40000 },
    { id: 'bud-3', categoryId: 'cat-software', categoryName: 'Software', year: new Date().getFullYear(), total: 1_860_000, months: 12, monthly: 155000 },
    { id: 'bud-4', categoryId: 'cat-marketing', categoryName: 'Marketing', year: new Date().getFullYear(), total: 1_920_000, months: 12, monthly: 160000 },
  ] as MockBudget[],
  settings: { maxPerTransaction: '500000.00', dailyTransferLimit: '2000000.00', dailyTransactionLimit: 25, requireApprovalForAll: true } as ExpenseSettings,
}

type MockBudget = Pick<Budget, 'id' | 'categoryId' | 'categoryName' | 'year' | 'total' | 'months' | 'monthly'>

/** What the budgets endpoint works out server-side: spent / remaining / pct_used per category. */
const mockBudgetRows = (year: number): Budget[] => mock.budgets.filter(budget => budget.year === year).map(budget => {
  const spent = mock.expenses.filter(row => row.entryType === 'EXPENSE' && row.categoryId === budget.categoryId && row.status !== 'REJECTED').reduce((sum, row) => sum + row.amount, 0)
  return { ...budget, spent, remaining: budget.total - spent, pctUsed: budget.total ? Math.round((spent / budget.total) * 1000) / 10 : 0 }
})

const mockCategorySpend = (): CategorySpend[] => {
  const byName = new Map<string, CategorySpend>()
  for (const name of ['Operations', 'Travel', 'Software', 'Marketing']) byName.set(name, { id: MOCK_CATEGORY_IDS[name], name, spent: 0, count: 0, purchased: 0, purchaseCount: 0, budget: mock.budgets.find(budget => budget.categoryId === MOCK_CATEGORY_IDS[name])?.total ?? 0 })
  for (const row of mock.expenses) {
    const entry = byName.get(row.category)
    if (!entry || row.status === 'REJECTED') continue
    if (row.entryType === 'EXPENSE') { entry.spent += row.amount; entry.count += 1 }
    if (row.entryType === 'PURCHASE') { entry.purchased += row.amount; entry.purchaseCount += 1 }
  }
  return [...byName.values()]
}

// ─── Reads ──────────────────────────────────────────────────────────────────

/**
 * "All dates" spelled out. With no dates the expenses endpoints answer for TODAY only (sink found the same), so a
 * business with months of expenses saw an empty list. Runs past today because an entry may be dated ahead.
 */
const everyDay = (startDate?: string, endDate?: string) => ({ startDate: startDate || '2020-01-01', endDate: endDate || `${new Date().getFullYear() + 1}-12-31` })

const getExpenses = async (businessId: string, query: ExpenseQuery): Promise<ExpensesPageData> => {
  const limit = query.limit ?? EXPENSES_PAGE_SIZE
  if (!isLive()) {
    const term = query.search.toLowerCase()
    const rows = mock.expenses.filter(row => (!query.entryType || query.entryType === 'ALL' || row.entryType === query.entryType) && (!term || `${row.name} ${row.reference} ${row.owner}`.toLowerCase().includes(term)) && (!query.status || row.status === query.status) && (!query.category || row.categoryId === query.category || row.category === query.category) && (!query.startDate || row.date >= query.startDate) && (!query.endDate || row.date <= query.endDate))
    return mockDelay({ rows: rows.slice((query.page - 1) * limit, query.page * limit), total: rows.length, pages: Math.max(Math.ceil(rows.length / limit), 1), totalExpenses: mock.expenses.filter(row => row.entryType === 'EXPENSE').reduce((sum, row) => sum + row.amount, 0), totalPurchases: mock.expenses.filter(row => row.entryType === 'PURCHASE').reduce((sum, row) => sum + row.amount, 0), summary: { spentThisMonth: 1_102_240, purchasedThisMonth: 240_000, accountBalance: 42800, bankName: 'VFD Microfinance Bank', accountNumber: '0048928210' } })
  }
  const params = new URLSearchParams({ page: String(query.page), limit: String(limit) })
  if (query.search) params.set('search', query.search)
  if (query.category) params.set('category', query.category)
  if (query.status) params.set('status', query.status)
  const dates = everyDay(query.startDate, query.endDate)
  params.set('start_date', dates.startDate)
  params.set('end_date', dates.endDate)
  if (query.entryType) params.set('entry_type', query.entryType)
  const response = await apiRequest<unknown>(`expenses/business/${businessId}/?${params.toString()}`)
  const page = paginated(response, limit)
  const summary = asRecord(at(response, 'results.summary'))
  return {
    rows: page.rows.map(mapExpense),
    total: page.total,
    pages: page.pages,
    totalExpenses: num(at(response, 'results.total_expenses')),
    totalPurchases: num(at(response, 'results.total_purchases')),
    summary: { spentThisMonth: num(summary.spent_this_month), purchasedThisMonth: num(summary.purchased_this_month), accountBalance: num(summary.account_balance), bankName: str(summary.bank_name), accountNumber: str(summary.account_number) },
  }
}

/** Search only once it is empty or 3+ characters, as sink does. */
const settledSearch = (search: string) => {
  const term = search.trim()
  return term.length === 0 || term.length >= 3 ? term : null
}

export const useExpenses = (query: ExpenseQuery) => {
  const { businessId } = useCurrentBusinessId()
  const search = settledSearch(query.search)
  const settled = { ...query, search: search ?? '' }
  return useQuery({
    queryKey: [...queryKeys.expenses, 'list', businessId, settled],
    queryFn: () => getExpenses(businessId as string, settled),
    enabled: (!isLive() || Boolean(businessId)) && search !== null,
    placeholderData: keepPreviousData,
  })
}

const getBudgets = async (businessId: string, year: number) => {
  if (!isLive()) return mockDelay(mockBudgetRows(year))
  const response = await apiRequest<unknown>(`expenses/business/${businessId}/budgets/?year=${year}`)
  return listFrom(response, ['data', 'data.data', 'results']).map(mapBudget)
}

/** One year's budgets (this year by default), with spent / remaining / pct_used from the backend. */
export const useBudgets = (year = new Date().getFullYear()) => {
  const { businessId } = useCurrentBusinessId()
  return useQuery({ queryKey: [...queryKeys.expenses, 'budgets', businessId, year], queryFn: () => getBudgets(businessId as string, year), enabled: !isLive() || Boolean(businessId), placeholderData: keepPreviousData })
}

const getCategorySpend = async (businessId: string) => {
  if (!isLive()) return mockDelay(mockCategorySpend())
  const response = await apiRequest<unknown>(`expenses/business/${businessId}/categories/?limit=200&year=${new Date().getFullYear()}`)
  return listFrom(response, ['data.data', 'data', 'results', 'results.data']).map(mapCategorySpend)
}

export const useCategorySpend = () => {
  const { businessId } = useCurrentBusinessId()
  return useQuery({ queryKey: [...queryKeys.expenses, 'categories', businessId], queryFn: () => getCategorySpend(businessId as string), enabled: !isLive() || Boolean(businessId) })
}

/** One category: its year so far, its budget (null when none is set) and the entries in the chosen dates. */
export type CategoryDetail = {
  name: string
  spent: number
  count: number
  purchased: number
  purchaseCount: number
  budget: Budget | null
  rows: Expense[]
  total: number
  pages: number
}
export type CategoryDetailQuery = { page: number; search: string; startDate: string; endDate: string; limit?: number }

const getCategoryDetail = async (businessId: string, categoryId: string, query: CategoryDetailQuery): Promise<CategoryDetail> => {
  const limit = query.limit ?? EXPENSES_PAGE_SIZE
  if (!isLive()) {
    const spend = mockCategorySpend().find(row => row.id === categoryId)
    const budget = mockBudgetRows(new Date().getFullYear()).find(row => row.categoryId === categoryId) ?? null
    const page = await getExpenses(businessId, { ...query, limit, category: categoryId, status: '' })
    return { name: spend?.name ?? '', spent: spend?.spent ?? 0, count: spend?.count ?? 0, purchased: spend?.purchased ?? 0, purchaseCount: spend?.purchaseCount ?? 0, budget, rows: page.rows, total: page.total, pages: page.pages }
  }
  const params = new URLSearchParams({ page: String(query.page), limit: String(limit), start_date: query.startDate, end_date: query.endDate })
  if (query.search) params.set('search', query.search)
  const response = await apiRequest<unknown>(`expenses/business/${businessId}/categories/${categoryId}/?${params.toString()}`)
  const summary = asRecord(at(response, 'results.summary'))
  const name = str(summary.category_name)
  const spent = num(summary.spent)
  const plan = asRecord(summary.budget)
  const total = num(plan.total_budget_amount)
  const months = num(plan.duration_months)
  const page = paginated(response, limit)
  return {
    name,
    spent,
    count: num(summary.transaction_count),
    purchased: num(summary.purchased),
    purchaseCount: num(summary.purchase_count),
    budget: str(plan.id) ? {
      id: str(plan.id), categoryId, categoryName: name, year: num(plan.year) || num(summary.year), total, months,
      monthly: num(plan.monthly_allocated_amount) || (months ? total / months : 0), spent,
      remaining: present(summary.remaining) ? num(summary.remaining) : total - spent,
      pctUsed: present(summary.pct_used) ? num(summary.pct_used) : total ? (spent / total) * 100 : 0,
    } : null,
    rows: page.rows.map(mapExpense).map(row => ({ ...row, category: row.category || name })),
    total: page.total,
    pages: page.pages,
  }
}

export const useCategoryDetail = (categoryId: string, query: CategoryDetailQuery) => {
  const { businessId } = useCurrentBusinessId()
  return useQuery({
    queryKey: [...queryKeys.expenses, 'category', businessId, categoryId, query],
    queryFn: () => getCategoryDetail(businessId as string, categoryId, query),
    enabled: Boolean(categoryId) && (!isLive() || Boolean(businessId)),
    placeholderData: (previous, previousQuery) => (previousQuery?.queryKey.includes(categoryId) ? previous : undefined),
  })
}

/** Logged entries and transfers together, every entry type. Used for the status totals, read from the latest 100. */
const getExpenseTransactions = async (businessId: string) => {
  if (!isLive()) return mockDelay([...mock.expenses])
  const dates = everyDay()
  const response = await apiRequest<unknown>(`expenses/business/${businessId}/transactions/?limit=100&entry_type=ALL&start_date=${dates.startDate}&end_date=${dates.endDate}`)
  return paginated(response, 100).rows.map(mapExpense)
}

export const useExpenseTransactions = () => {
  const { businessId } = useCurrentBusinessId()
  return useQuery({ queryKey: [...queryKeys.expenses, 'transactions', businessId], queryFn: () => getExpenseTransactions(businessId as string), enabled: !isLive() || Boolean(businessId) })
}

const getRecentActivity = async (businessId: string): Promise<ActivityRow[]> => {
  if (!isLive()) return mockDelay(mock.expenses.slice(0, 6).map(row => ({ id: row.id, name: row.name, category: row.category, by: row.owner, amount: row.amount, status: row.status, createdAt: row.createdAt })))
  const response = await apiRequest<unknown>(`expenses/business/${businessId}/recent-activity/?limit=10`)
  return paginated(response, 10).rows.map(value => {
    const row = mapExpense(value)
    return { id: row.id, name: row.name, category: row.category, by: row.owner, amount: row.amount, status: row.status, createdAt: row.createdAt || row.date }
  })
}

export const useRecentExpenseActivity = (enabled = true) => {
  const { businessId } = useCurrentBusinessId()
  return useQuery({ queryKey: [...queryKeys.expenses, 'activity', businessId], queryFn: () => getRecentActivity(businessId as string), enabled: enabled && (!isLive() || Boolean(businessId)) })
}

const getSpendByUser = async (businessId: string): Promise<UserSpend[]> => {
  if (!isLive()) return mockDelay([{ id: 'u1', name: 'David Cole', total: 806240 }, { id: 'u2', name: 'Tobi Olosunde', total: 320000 }, { id: 'u3', name: 'Maya Chen', total: 144000 }])
  // Shown inside the month's budget card, so this month.
  const now = new Date()
  const response = await apiRequest<unknown>(`expenses/business/${businessId}/spend-by-user/?limit=8&start_date=${isoDay(new Date(now.getFullYear(), now.getMonth(), 1))}&end_date=${isoDay(now)}`)
  return paginated(response, 8).rows.map(value => {
    const row = asRecord(value)
    return { id: str(row.user_id), name: str(row.user_name) || 'Unknown', total: num(row.total_spent) }
  })
}

export const useSpendByUser = () => {
  const { businessId } = useCurrentBusinessId()
  return useQuery({ queryKey: [...queryKeys.expenses, 'spend-by-user', businessId], queryFn: () => getSpendByUser(businessId as string), enabled: !isLive() || Boolean(businessId) })
}

const getSettings = async (businessId: string) => {
  if (!isLive()) return mockDelay({ ...mock.settings })
  return mapSettings(await apiRequest<unknown>(`expenses/settings/${businessId}/`))
}

export const useExpenseSettings = () => {
  const { businessId } = useCurrentBusinessId()
  return useQuery({ queryKey: [...queryKeys.expenses, 'settings', businessId], queryFn: () => getSettings(businessId as string), enabled: !isLive() || Boolean(businessId) })
}

// ─── Transfers ──────────────────────────────────────────────────────────────

/** status is one of sink's TRANSFER_STATUSES or 'ALL' (the backend's own "everything" value). */
export type TransferQuery = { page: number; status: string; search: string; limit?: number; startDate?: string; endDate?: string }

export const getTransfers = async (businessId: string, query: TransferQuery) => {
  const limit = query.limit ?? EXPENSES_PAGE_SIZE
  if (!isLive()) {
    const term = query.search.trim().toLowerCase()
    const rows = mock.transfers.filter(row => (!query.startDate || String(row.createdAt ?? '').slice(0, 10) >= query.startDate) && (!query.endDate || String(row.createdAt ?? '').slice(0, 10) <= query.endDate) && (!query.status || query.status === 'ALL' || row.status === query.status) && (!term || `${row.reference} ${row.beneficiaryName} ${row.beneficiaryAccount} ${row.narration}`.toLowerCase().includes(term)))
    return mockDelay({ rows: rows.slice((query.page - 1) * limit, query.page * limit), total: rows.length, pages: Math.max(Math.ceil(rows.length / limit), 1) })
  }
  const params = new URLSearchParams({ page: String(query.page), limit: String(limit) })
  if (query.status) params.set('status', query.status)
  if (query.search) params.set('search', query.search)
  const dates = everyDay(query.startDate, query.endDate)
  params.set('start_date', dates.startDate)
  params.set('end_date', dates.endDate)
  const response = await apiRequest<unknown>(`expenses/transfers/${businessId}/?${params.toString()}`)
  const page = paginated(response, limit)
  return { rows: page.rows.map(mapTransfer), total: page.total, pages: page.pages }
}

export const useExpenseTransfers = (query: TransferQuery, enabled = true) => {
  const { businessId } = useCurrentBusinessId()
  return useQuery({
    queryKey: [...queryKeys.expenseTransfers, 'list', businessId, query],
    queryFn: () => getTransfers(businessId as string, query),
    enabled: enabled && (!isLive() || Boolean(businessId)),
    placeholderData: keepPreviousData,
  })
}

/** Payouts waiting on a decision, for the Approvals tab badge (sink: PendingApprovalsBanner reads PENDING_APPROVAL). */
export const usePendingTransfers = () => {
  const { canApprove, canTransfer } = useExpensePermissions()
  const relevant = canApprove || canTransfer
  const transfers = useExpenseTransfers({ page: 1, status: 'PENDING_APPROVAL', search: '', limit: 10 }, relevant)
  const rows = transfers.data?.rows ?? []
  return {
    total: transfers.data?.total ?? 0,
    /** Only counted across the first page, so it is phrased as "some of these" (sink does the same). */
    yours: rows.filter(row => row.canApprove).length,
    value: rows.reduce((sum, row) => sum + row.amount, 0),
  }
}

/** Just the number, for the sidebar and tab badges. */
export const usePendingApprovalCount = () => usePendingTransfers().total

// ─── Team approval rights (owner only) ──────────────────────────────────────

const getTeam = async (businessId: string): Promise<TeamMember[]> => {
  if (!isLive()) return mockDelay([...mockTeam])
  const response = await apiRequest<unknown>(`business/list_attendants/${businessId}/`)
  return listFrom(response, ['data', 'results', 'attendants', 'data.data', 'results.data']).map(mapTeamMember).filter(member => member.id)
}

export const useTeamMembers = (enabled = true) => {
  const { businessId } = useCurrentBusinessId()
  return useQuery({ queryKey: [...queryKeys.expenses, 'team', businessId], queryFn: () => getTeam(businessId as string), enabled: enabled && (!isLive() || Boolean(businessId)) })
}

const getRights = async (memberId: string) => {
  if (!isLive()) return mockDelay({ ...(mockRights[memberId] ?? { role: '', canLog: false, canInitiate: false, canApprove: false, maxTransfer: '', dailyTransfer: '', dailyCount: '', maxApproval: '' }) })
  return mapRights(await apiRequest<unknown>(`business/attendant_permissions/${memberId}/`))
}

export const useApprovalRights = (memberId: string) => useQuery({ queryKey: [...queryKeys.expenses, 'rights', memberId], queryFn: () => getRights(memberId), enabled: Boolean(memberId) })

// ─── Mutations ──────────────────────────────────────────────────────────────

const useInvalidateExpenses = () => {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.expenses })
    queryClient.invalidateQueries({ queryKey: queryKeys.expenseTransfers })
    queryClient.invalidateQueries({ queryKey: queryKeys.wallet })
  }
}

const lineBody = (line: ExpenseLine) => ({ name: line.name, amount: line.amount, ...(line.categoryId ? { category_id: line.categoryId } : {}) })

/** One line goes up flat; several go up as the bulk body. Answers with how many entries were made. */
const createExpense = async ({ businessId, input }: { businessId: string; input: ExpenseBatchInput }) => {
  if (!isLive()) {
    const made = input.items.map((line, index) => ({ ...mockExpense(`EXP-${2042 + mock.expenses.length + index}`, line.name, 'Operations', 'Tobi Olosunde', line.amount, 'PENDING_APPROVAL', 0), entryType: input.entryType, categoryId: line.categoryId, note: input.note ?? '', date: input.date }))
    mock.expenses = [...made, ...mock.expenses]
    return mockDelay(made.length, 600)
  }
  const shared = { entry_type: input.entryType, date: input.date, ...(input.note ? { note: input.note } : {}) }
  const body = input.items.length === 1 ? { ...shared, ...lineBody(input.items[0]) } : { ...shared, items: input.items.map(lineBody) }
  await apiRequest<unknown>(`expenses/business/${businessId}/`, { method: 'POST', body })
  return input.items.length
}

/** Also reclassifies: entry_type and category_id go up with every edit. A transfer left without a category sends category_id: null, which clears the old one. */
const updateExpense = async ({ id, input }: { id: string; input: ExpenseInput }) => {
  if (!isLive()) {
    mock.expenses = mock.expenses.map(row => (row.id === id ? { ...row, entryType: input.entryType, name: input.name, amount: input.amount, date: input.date, note: input.note ?? '', categoryId: input.categoryId } : row))
    return mockDelay(null, 500)
  }
  return apiRequest<unknown>(`expenses/${id}/`, { method: 'PATCH', body: { entry_type: input.entryType, name: input.name, amount: input.amount, date: input.date, ...(input.categoryId ? { category_id: input.categoryId } : input.entryType === 'TRANSFER' ? { category_id: null } : {}), ...(input.note ? { note: input.note } : {}) } })
}

const deleteExpense = async (id: string) => {
  if (!isLive()) {
    mock.expenses = mock.expenses.filter(row => row.id !== id)
    return mockDelay(null, 400)
  }
  return apiRequest<unknown>(`expenses/${id}/`, { method: 'DELETE' })
}

/** Who decides things in mock mode: the signed-in demo owner. */
const MOCK_APPROVER = 'Kemi Adeyemi'

const decideMock = <T extends { id: string; status: string }>(rows: T[], id: string, status: string) => rows.map(row => (row.id === id ? { ...row, status, canApprove: false } : row))

const approveExpense = async ({ id, pin }: { id: string; pin: string }) => {
  if (!isLive()) {
    if (pin === '0000') throw new Error('Invalid transaction PIN.')
    mock.expenses = decideMock(mock.expenses, id, 'APPROVED').map(row => (row.id === id ? { ...row, approvedBy: MOCK_APPROVER } : row))
    return mockDelay(null, 600)
  }
  return apiRequest<unknown>(`expenses/${id}/approve/`, { method: 'POST', body: { pin } })
}

const rejectExpense = async ({ id, reason }: { id: string; reason: string }) => {
  if (!isLive()) {
    mock.expenses = decideMock(mock.expenses, id, 'REJECTED').map(row => (row.id === id ? { ...row, rejectedBy: MOCK_APPROVER, rejectionReason: reason } : row))
    return mockDelay(null, 600)
  }
  return apiRequest<unknown>(`expenses/${id}/reject/`, { method: 'POST', body: { rejection_reason: reason } })
}


const approveTransfer = async ({ id, pin }: { id: string; pin: string }) => {
  if (!isLive()) {
    if (pin === '0000') throw new Error('Invalid transaction PIN.')
    mock.transfers = decideMock(mock.transfers, id, 'SUCCESS').map(row => (row.id === id ? { ...row, approvedByName: MOCK_APPROVER, approvedAt: new Date().toISOString() } : row))
    return mockDelay(null, 600)
  }
  return apiRequest<unknown>(`expenses/transfers/${id}/approve/`, { method: 'POST', headers: idempotencyHeader(), body: { pin } })
}

const rejectTransfer = async ({ id, reason }: { id: string; reason: string }) => {
  if (!isLive()) {
    mock.transfers = decideMock(mock.transfers, id, 'REJECTED').map(row => (row.id === id ? { ...row, rejectedByName: MOCK_APPROVER, rejectedAt: new Date().toISOString(), rejectionReason: reason } : row))
    return mockDelay(null, 600)
  }
  return apiRequest<unknown>(`expenses/transfers/${id}/reject/`, { method: 'POST', body: { rejection_reason: reason } })
}

export type InitiateTransferInput = {
  businessId: string
  entryType: EntryType
  amount: number
  accountNumber: string
  bankCode: string
  categoryId?: string
  /** A split payout: one bank transfer, one entry per category. The amount is their sum. */
  items?: ExpenseLine[]
  narration?: string
  pin: string
}

export type InitiatedTransfer = { status: string; reference: string; charges: number; stampDuty: number; totalDebit: number; hasFees: boolean }

/** Answers with SUCCESS when it executed straight away, or a pending status when routed for approval. */
const initiateTransfer = async ({ businessId, entryType, amount, accountNumber, bankCode, categoryId, items, narration, pin }: InitiateTransferInput): Promise<InitiatedTransfer> => {
  const split = items && items.length > 0 ? items : null
  if (!isLive()) {
    const reference = `PAY-${1000 + mock.transfers.length}`
    const lines = (split ?? []).map((line, index) => ({ id: `${reference}-${index}`, categoryId: line.categoryId, category: Object.entries(MOCK_CATEGORY_IDS).find(([, id]) => id === line.categoryId)?.[0] ?? '', name: line.name, amount: line.amount, note: '' }))
    mock.transfers = [{ ...mockTransfer(reference, amount, 'Operations', 'ATLAS PRINT CO', 'Zenith Bank', narration ?? '', 'PENDING_APPROVAL', 'Tobi Olosunde', 0, { initiatedBy: 'me' }), entryType, items: lines, beneficiaryAccount: accountNumber }, ...mock.transfers]
    return mockDelay({ status: 'PENDING_APPROVAL', reference, ...expenseTransferFees(amount), hasFees: true }, 800)
  }
  const response = await apiRequest<unknown>(`expenses/transfers/initiate/${businessId}/`, {
    method: 'POST',
    headers: idempotencyHeader(),
    body: {
      business_id: businessId, entry_type: entryType, amount: amount.toFixed(2), account_number: accountNumber, bank_code: bankCode, pin,
      ...(split
        ? { items: split.map(line => ({ category_id: line.categoryId, amount: line.amount.toFixed(2), ...(line.name ? { name: line.name } : {}) })) }
        : categoryId ? { category_id: categoryId } : {}),
      ...(narration ? { narration } : {}),
    },
  })
  const data = asRecord(at(response, 'data'))
  return {
    status: str(data.status).toUpperCase() || str(at(response, 'status')).toUpperCase(),
    reference: str(data.payment_reference),
    charges: num(data.charges),
    stampDuty: num(data.stamp_duty),
    totalDebit: num(data.total_debit),
    hasFees: present(data.total_debit),
  }
}

const createBudget = async ({ businessId, input }: { businessId: string; input: BudgetInput }) => {
  if (!isLive()) {
    mock.budgets = [...mock.budgets, { id: `bud-${Date.now()}`, categoryId: input.categoryId, categoryName: Object.entries(MOCK_CATEGORY_IDS).find(([, id]) => id === input.categoryId)?.[0] ?? input.categoryId, year: input.year, total: input.total, months: input.months, monthly: input.total / input.months }]
    return mockDelay(null, 500)
  }
  return apiRequest<unknown>(`expenses/business/${businessId}/budgets/`, { method: 'POST', body: { category_id: input.categoryId, year: input.year, total_budget_amount: input.total, duration_months: input.months } })
}

const editBudget = async ({ businessId, budgetId, input }: { businessId: string; budgetId: string; input: BudgetInput }) => {
  if (!isLive()) {
    mock.budgets = mock.budgets.map(row => (row.id === budgetId ? { ...row, year: input.year, total: input.total, months: input.months, monthly: input.total / input.months } : row))
    return mockDelay(null, 500)
  }
  return apiRequest<unknown>(`expenses/business/${businessId}/budgets/${budgetId}/`, { method: 'PATCH', body: { category_id: input.categoryId, year: input.year, total_budget_amount: input.total, duration_months: input.months } })
}

const deleteBudget = async ({ businessId, budgetId }: { businessId: string; budgetId: string }) => {
  if (!isLive()) {
    mock.budgets = mock.budgets.filter(row => row.id !== budgetId)
    return mockDelay(null, 400)
  }
  return apiRequest<unknown>(`expenses/business/${businessId}/budgets/${budgetId}/`, { method: 'DELETE' })
}

const saveSettings = async ({ businessId, settings }: { businessId: string; settings: ExpenseSettings }) => {
  if (!isLive()) {
    mock.settings = settings
    return mockDelay(null, 500)
  }
  return apiRequest<unknown>(`expenses/settings/${businessId}/`, { method: 'PATCH', body: { max_amount_per_transaction: settings.maxPerTransaction, daily_transfer_limit: settings.dailyTransferLimit, daily_transaction_limit: settings.dailyTransactionLimit, require_approval_for_all: settings.requireApprovalForAll } })
}

const useExpenseMutation = <TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>) => {
  const invalidate = useInvalidateExpenses()
  // Refresh the lists after a failure too: a request that got no answer may still have done its work.
  return useMutation({ mutationFn, onSettled: invalidate })
}

export const useCreateExpense = () => useExpenseMutation(createExpense)
export const useUpdateExpense = () => useExpenseMutation(updateExpense)
export const useDeleteExpense = () => useExpenseMutation(deleteExpense)
export const useApproveExpense = () => useExpenseMutation(approveExpense)
export const useRejectExpense = () => useExpenseMutation(rejectExpense)
export const useApproveTransfer = () => useExpenseMutation(approveTransfer)
export const useRejectTransfer = () => useExpenseMutation(rejectTransfer)
export const useInitiateTransfer = () => useExpenseMutation(initiateTransfer)
export const useCreateBudget = () => useExpenseMutation(createBudget)
export const useEditBudget = () => useExpenseMutation(editBudget)
export const useDeleteBudget = () => useExpenseMutation(deleteBudget)
export const useSaveExpenseSettings = () => useExpenseMutation(saveSettings)

/** PATCH business/attendant_permissions/{id}/ with sink's StaffExpensePermissions body. Blank caps go up as null. */
const saveRights = async ({ memberId, rights }: { memberId: string; rights: ApprovalRights }) => {
  if (!isLive()) {
    mockRights[memberId] = { ...rights }
    return mockDelay(null, 500)
  }
  const amountOrNull = (value: string) => (value.trim() ? (Number(value) || 0).toFixed(2) : null)
  return apiRequest<unknown>(`business/attendant_permissions/${memberId}/`, {
    method: 'PATCH',
    body: {
      can_log_expenses: rights.canLog,
      can_initiate_expense_transfer: rights.canInitiate,
      can_approve_expenses: rights.canApprove,
      max_expense_transfer_amount: amountOrNull(rights.maxTransfer),
      daily_expense_transfer_limit: amountOrNull(rights.dailyTransfer),
      daily_expense_transaction_limit: rights.dailyCount.trim() ? Number(rights.dailyCount) || 0 : null,
      max_expense_approval_amount: amountOrNull(rights.maxApproval),
    },
  })
}

export const useSaveApprovalRights = () => useExpenseMutation(saveRights)
