import { ArrowLeft, CalendarRange, ChevronRight, CreditCard, PiggyBank, TrendingUp, Wallet } from 'lucide-react'
import { useParams } from 'react-router'
import { entryTypeLabel, type Expense } from '@/api/expenses'
import { DateRangeFilter } from '@/components/ui/DateRangeFilter'
import { KitEmpty, KitSearch, StatTile, StatTileSkeleton } from '@/components/ui/KitExtras'
import { KitPage } from '@/components/ui/KitPage'
import { ListSkeleton } from '@/components/ui/Skeleton'
import { Pagination } from '@/components/ui/Pagination'
import { KitButton } from '@/components/ui/PaymentKit'
import { cn } from '@/lib/cn'
import { BudgetModal } from './components/BudgetModal'
import { ExpenseDetailsModal } from './components/ExpenseDialogs'
import { expenseStatusClass, expenseStatusLabel } from './format'
import type { BudgetHealth } from './hooks/useBudgetsTab'
import { useExpenseCategory } from './hooks/useExpenseCategory'

const BAR: Record<BudgetHealth, string> = { over: 'bg-[#C72D34]', near: 'bg-[#D99A1E]', ok: 'bg-secondary' }
const TEXT: Record<BudgetHealth, string> = { over: 'text-[#C72D34]', near: 'text-[#8F5F00]', ok: 'text-brand' }

/** One entry as a row: the whole row opens its details. */
function EntryRow({ row, amount, onOpen }: { row: Expense; amount: string; onOpen: () => void }) {
  const decided = row.rejectedBy ? `Rejected by ${row.rejectedBy}` : row.approvedBy ? `Approved by ${row.approvedBy}` : ''
  return <li><button type="button" onClick={onOpen} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/60 sm:px-5">
    <span className="min-w-0 flex-1">
      <span className="flex items-center gap-1.5"><span className="truncate text-xs font-extrabold">{row.name || row.reference}</span>{row.entryType !== 'EXPENSE' && <span className={cn('shrink-0 rounded px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-wide', row.entryType === 'PURCHASE' ? 'bg-[#E8F2FF] text-[#1367D8]' : 'bg-muted text-muted-foreground')}>{entryTypeLabel(row.entryType)}</span>}</span>
      <span className="mt-1 block truncate text-[10px] text-muted-foreground">{[row.date, row.owner, decided].filter(Boolean).join(' · ')}</span>
    </span>
    <span className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-4">
      <span className={cn('whitespace-nowrap rounded-full px-2.5 py-1 text-[9px] font-extrabold sm:order-none', expenseStatusClass(row.status))}>{expenseStatusLabel(row.status)}</span>
      <span className="order-first text-xs font-extrabold sm:order-none sm:min-w-[110px] sm:text-right">{amount}</span>
    </span>
    <ChevronRight size={15} className="shrink-0 text-muted-foreground"/>
  </button></li>
}

/** Expenses › a category: its budget and everything recorded in it. */
export default function ExpenseCategoryPage() {
  const { categoryId = '' } = useParams()
  return <Category key={categoryId} categoryId={categoryId}/>
}

function Category({ categoryId }: { categoryId: string }) {
  const page = useExpenseCategory(categoryId)
  const { stats, budget, filters } = page

  return <KitPage>
    <div>
      <button type="button" onClick={page.back} className="-ml-2 inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-[11px] font-extrabold text-muted-foreground hover:bg-white hover:text-foreground"><ArrowLeft size={14}/>Back</button>
      <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0"><p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-brand">Expense category</p><h1 className="mt-1 text-2xl font-extrabold tracking-[-0.03em] [overflow-wrap:anywhere]">{page.name}</h1></div>
        {page.canManageBudget && !page.loading && !page.error && <KitButton onClick={page.budgetModal.open} className="min-h-11 sm:min-h-0"><PiggyBank size={14}/>{budget ? 'Edit budget' : 'Set budget'}</KitButton>}
      </div>
    </div>

    {page.error
      ? <section className="rounded-2xl border border-border bg-white"><KitEmpty icon={<CreditCard size={18}/>} title="We couldn’t open this category" note={page.error} action={<KitButton onClick={page.retry}>Try again</KitButton>}/></section>
      : <>
        <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:gap-4 xl:grid-cols-4">
          {page.loading
            ? Array.from({ length: 4 }, (_, index) => <StatTileSkeleton key={index}/>)
            : <>
              <StatTile label="Spent" value={stats.spent} note={stats.spentNote} icon={CreditCard}/>
              <StatTile label="Budget" value={stats.budget} note={stats.budgetNote} icon={PiggyBank} tone="blue"/>
              <StatTile label="Remaining" value={stats.remaining} note={stats.remainingNote} icon={Wallet} tone="amber"/>
              <StatTile label="Monthly target" value={stats.monthly} note={stats.monthlyNote} icon={TrendingUp}/>
            </>}
        </div>

        {budget && <section className="rounded-2xl border border-border bg-white p-5">
          <div className="flex items-center justify-between gap-3"><h2 className="text-sm font-extrabold">Budget used</h2><span className={cn('shrink-0 text-sm font-extrabold', TEXT[budget.health])}>{budget.health === 'over' ? `Over budget · ${budget.percent}%` : `${budget.percent}%`}</span></div>
          <div role="progressbar" aria-label="Budget used" aria-valuenow={Math.min(budget.percent, 100)} aria-valuemin={0} aria-valuemax={100} className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted"><div className={cn('h-full rounded-full', BAR[budget.health])} style={{ width: `${Math.min(budget.percent, 100)}%` }}/></div>
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground"><CalendarRange size={13} className="shrink-0"/>{page.usedLabel}</p>
          {page.overBy && <p className="mt-2 text-[11px] font-bold text-[#C72D34]">This category is {page.overBy} over its budget.</p>}
        </section>}

        <section className="min-w-0 overflow-hidden rounded-2xl border border-border bg-white">
          <div className="border-b border-border p-4 sm:px-5">
            <div className="flex items-center justify-between gap-3"><div className="min-w-0"><h2 className="text-sm font-extrabold">Recorded in this category</h2>{stats.purchaseCount > 0 && <p className="mt-1 text-[10px] text-muted-foreground">Purchases ({stats.purchased}) are counted apart from spend and budget.</p>}</div><span className="shrink-0 text-[11px] font-bold text-muted-foreground">{page.total} {page.total === 1 ? 'entry' : 'entries'}</span></div>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
              <KitSearch value={filters.searchInput} onChange={filters.setSearch} placeholder="Search by name"/>
              <DateRangeFilter value={filters.range} onChange={filters.setRange} placeholder="This year" className="w-full sm:w-auto"/>
            </div>
          </div>
          {page.rowsLoading
            ? <ListSkeleton rows={5} className="px-5" rowClassName="flex items-center gap-4 border-b border-border py-4 last:border-0"/>
            : page.rows.length === 0
              ? <KitEmpty icon={<CreditCard size={18}/>} title={filters.active ? 'Nothing matches' : 'Nothing recorded yet'} note={filters.active ? 'Try another name or other dates.' : 'Expenses you record in this category will show here.'} action={filters.active ? <KitButton variant="secondary" onClick={filters.clear}>Clear filters</KitButton> : undefined}/>
              : <ul className={cn('divide-y divide-border', page.refreshing && 'opacity-60')}>{page.rows.map(row => <EntryRow key={row.id} row={row} amount={page.money(row.amount)} onOpen={() => page.view(row)}/>)}</ul>}
          {page.pagination.pages > 1 && <Pagination currentPage={page.pagination.page} totalPages={page.pagination.pages} onPageChange={page.pagination.setPage} className="border-border"/>}
        </section>
      </>}

    {/* Read only here: editing, deleting and approving stay on the Expenses page. */}
    <ExpenseDetailsModal expense={page.viewing && { ...page.viewing, canApprove: false }} canEdit={false} onClose={page.closeView} onEdit={page.closeView} onReview={page.closeView}/>
    <BudgetModal open={page.budgetModal.isOpen} budget={budget} presetCategoryId={categoryId} onClose={page.budgetModal.close}/>
  </KitPage>
}
