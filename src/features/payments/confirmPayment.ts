import { getTransfers, type ExpenseTransfer } from '@/api/expenses'
import { getWalletPage, type WalletTrx } from '@/api/transactions'
import { ApiError } from '@/lib/api-client'
import { UnconfirmedError } from '@/lib/api-error'

/**
 * A payment request can do its work and still never answer us: the bank is slow and the server gives up waiting,
 * or the connection drops. That is not a failed payment, and saying so gets people paid twice. So when there is no
 * proper answer we look for the payment itself.
 *
 * `knownIds` is what was already on the list before sending. Only a NEW row can be this payment, so an identical
 * one made earlier is never mistaken for it. Without that list nothing is claimed.
 */
export type KnownIds = Set<string> | null

/** No answer, the same payment still running (409), or a server fault after the request was accepted: the money may have moved. */
export const outcomeUnknown = (error: unknown) => error instanceof UnconfirmedError || (error instanceof ApiError && (error.status >= 500 || error.status === 409))

export const FAILED_STATUS = /^(FAILED|REJECTED|DECLINED|REVERSED|CANCELLED)$/
/** Accepted and on its way at the bank; not waiting on anyone here. */
export const PROCESSING_STATUS = /^(PROCESSING|IN_PROGRESS)$/
export const PAID_STATUS = /^(SUCCESS|SUCCESSFUL|COMPLETED|APPROVED|PAID)$/

const LOOK = 30
/** Seconds between looks: a slow bank can take a while to show up. */
const WAITS = [1, 3, 5, 8, 10]

const expenseRows = async (businessId: string) => (await getTransfers(businessId, { page: 1, status: 'ALL', search: '', limit: LOOK })).rows
const walletRows = async (bankId: string) => (await getWalletPage(bankId, { page: 1, search: '', filter: 'DEBIT', startDate: '', endDate: '', limit: LOOK })).transactions

const ids = async (rows: Promise<{ id: string }[]>): Promise<KnownIds> => rows.then(list => new Set(list.map(row => row.id)), () => null)
export const knownExpenseTransfers = (businessId: string) => ids(expenseRows(businessId))
export const knownWalletDebits = (bankId: string) => ids(walletRows(bankId))

const lookFor = async <T extends { id: string; status: string }>(known: KnownIds, load: () => Promise<T[]>, matches: (row: T) => boolean): Promise<T | null> => {
  if (!known) return null
  let latest: T | null = null
  for (const seconds of WAITS) {
    await new Promise(resolve => setTimeout(resolve, seconds * 1000))
    const rows = await load().catch(() => [] as T[])
    const found = rows.find(row => !known.has(row.id) && matches(row))
    // The record is saved before the bank is called, so it can show up while still PROCESSING: wait for the result.
    if (found) latest = found
    if (latest && !PROCESSING_STATUS.test(latest.status)) return latest
  }
  return latest
}

const same = (a: number, b: number) => Math.abs(a - b) < 0.005

export const findExpenseTransfer = (known: KnownIds, businessId: string, sent: { amount: number; accountNumber: string }): Promise<ExpenseTransfer | null> =>
  lookFor(known, () => expenseRows(businessId), row => same(row.amount, sent.amount) && row.beneficiaryAccount === sent.accountNumber)

export const findWalletTransfer = (known: KnownIds, bankId: string, sent: { amount: number; totalDebit: number; accountNumber: string }): Promise<WalletTrx | null> =>
  lookFor(known, () => walletRows(bankId), row => (same(row.amount, sent.amount) || same(row.amount, sent.totalDebit)) && row.accountNumber === sent.accountNumber)

/** The current state of one payout, for an approval that got no answer. Null when it can't be read. */
export const expenseTransferStatus = async (businessId: string, id: string) => {
  let latest: string | null = null
  for (const seconds of WAITS) {
    await new Promise(resolve => setTimeout(resolve, seconds * 1000))
    const row = await getTransfers(businessId, { page: 1, status: 'ALL', search: '', limit: 100 }).then(page => page.rows.find(item => item.id === id), () => undefined)
    if (row && row.status !== 'PENDING_APPROVAL') latest = row.status
    if (latest && !PROCESSING_STATUS.test(latest)) return latest
  }
  return latest
}
