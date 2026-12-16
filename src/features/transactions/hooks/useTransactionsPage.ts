import { useState } from 'react'
import { toast } from 'sonner'
import { useBusinessBanks, useWalletAccount, type TransactionFilter, type TransactionStatusFilter } from '@/api/transactions'
import { useDateRangeFilter } from '@/hooks/useDateRangeFilter'
import { useDebounce } from '@/hooks/useDebounce'
import { useDisclosure } from '@/hooks/useDisclosure'
import { useFormatMoney } from '@/hooks/useFormatMoney'
import { exportTransactionsCsv } from '../format'
import { useTransactionDetails } from './useTransactionDetails'
import { isReloading } from '@/lib/query-state'

export const TRANSACTION_FILTERS: readonly { value: TransactionFilter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'CREDIT', label: 'Credit' },
  { value: 'DEBIT', label: 'Debit' },
  { value: 'TRANSFER', label: 'Bank transfer' },
  { value: 'CARD', label: 'Card payment' },
  { value: 'ONLINE', label: 'Online payment' },
]

export const STATUS_FILTERS: readonly { value: TransactionStatusFilter; label: string }[] = [
  { value: 'ALL', label: 'All statuses' },
  { value: 'SUCCESS', label: 'Successful' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'REVERSED', label: 'Reversal' },
]

/** Transactions screen: sink's filters (search, type, dates) with server-side pagination, on the selected account. */
export function useTransactionsPage() {
  const banks = useBusinessBanks()
  const money = useFormatMoney()
  const details = useTransactionDetails()
  const report = useDisclosure()

  const [searchInput, setSearchInput] = useState('')
  const search = useDebounce(searchInput, 500)
  const [filter, setFilter] = useState<TransactionFilter>('ALL')
  const [status, setStatus] = useState<TransactionStatusFilter>('ALL')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const dates = useDateRangeFilter({ onChange: () => setPage(1) })

  const account = useWalletAccount({ page, search, filter, status, startDate: dates.startDate, endDate: dates.endDate, limit: pageSize })
  const data = account.data
  const rows = data?.transactions ?? []

  const exportCsv = () => {
    if (!rows.length) { toast.info('There are no transactions to export for these filters.'); return }
    exportTransactionsCsv(rows)
    report.close()
  }

  return {
    loading: banks.loading || isReloading(account),
    /** The figures follow the dates and filters, not the page number, so turning a page leaves them alone. */
    statsLoading: banks.loading || (isReloading(account) && page === 1),
    noAccount: !banks.loading && !banks.selectedBankId && !data,
    refreshing: account.isFetching && !isReloading(account),
    accountLabel: banks.selectedBank?.account_name || data?.wallet?.accountName || 'Main account',
    stats: {
      inflow: money(data?.inflow ?? 0),
      outflow: money(data?.outflow ?? 0),
      balance: money(data?.wallet?.balance ?? 0),
      count: (data?.total ?? 0).toLocaleString(),
    },
    rows,
    filters: {
      searchInput,
      setSearch: (value: string) => { setSearchInput(value); setPage(1) },
      filter,
      setFilter: (value: TransactionFilter) => { setFilter(value); setPage(1) },
      status,
      setStatus: (value: TransactionStatusFilter) => { setStatus(value); setPage(1) },
      dateRange: dates.range,
      setDateRange: dates.setRange,
    },
    report,
    exportCsv,
    pagination: { page, pages: data?.pages ?? 1, setPage, pageSize, setPageSize: (size: number) => { setPageSize(size); setPage(1) } },
    details,
  }
}
