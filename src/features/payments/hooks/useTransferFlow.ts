import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { useLocation } from 'react-router'
import { toast } from 'sonner'
import { errorMessage } from '@/api/auth'
import { ENTRY_TYPES, entryTypeLabel, useInitiateTransfer, type EntryType, type InitiatedTransfer } from '@/api/expenses'
import { extractTransactionId, transferStatus, useBeneficiaryEnquiry, useBusinessBanks, useExpenseCategories, useRecentBeneficiaries, useTransfer, useTransferBanks, useWalletBalances, type RecentBeneficiary } from '@/api/transactions'
import { maskAccount } from '@/features/transactions/format'
import type { ReceiptDetails } from '@/features/transactions/types'
import { useFormatMoney } from '@/hooks/useFormatMoney'
import { usePermissions } from '@/hooks/usePermissions'
import { expenseTransferFees, walletTransferFees } from '@/lib/transfer-fees'
import { paths } from '@/routes/paths'
import { FAILED_STATUS, findExpenseTransfer, findWalletTransfer, knownExpenseTransfers, knownWalletDebits, outcomeUnknown, PAID_STATUS, PROCESSING_STATUS, type KnownIds } from '../confirmPayment'
import { TRANSFER_DETAIL_FIELDS, transferSchema, type TransferValues } from '../schemas'

/**
 * Two-step transfer, as in sink-inventory: (1) account, beneficiary bank + 10-digit number with an
 * automatic name enquiry, amount, narration; (2) review with the charges, stamp duty and the 4-digit PIN.
 * The review previews the fees (lib/transfer-fees): sink's wallet table for wallet/transfer, and sink's expense
 * estimate (plus the stamp duty the expense route returns) for an expense account, labelled as an estimate.
 * Once a transfer is answered, its own figures are shown.
 * Who may pay from what (sink): wallet accounts need manage_bank_details and can_initiate_expense_transfer;
 * an expense account needs can_initiate_expense_transfer.
 * Main and sub-accounts pay through wallet/transfer; an expense account goes through the expense
 * transfer route, where the backend either releases it or holds it for approval. That route also says what the
 * money is (entry_type: expense, stock purchase or transfer) and may split one payout across several categories:
 * one bank transfer and one fee for the total, one entry per category.
 */
export function useTransferFlow({ bankId }: { bankId?: string } = {}) {
  const location = useLocation()
  const banks = useBusinessBanks()
  const { canWalletTransfer, canTransferExpenses } = usePermissions()
  /** The accounts this login may pay from. */
  const payable = useMemo(() => banks.banks.filter(bank => (bank.isExpenses ? canTransferExpenses : canWalletTransfer)), [banks.banks, canTransferExpenses, canWalletTransfer])
  const allowedId = (id: string | null | undefined) => (id && payable.some(bank => bank.id === id) ? id : '')
  const money = useFormatMoney()
  const balances = useWalletBalances(banks.banks)
  // An explicit account (e.g. Transfer on an expense account) wins over one passed through navigation state.
  const stateBank = allowedId(bankId ?? (location.state as { bankId?: string } | null)?.bankId) || undefined
  const defaultBank = allowedId(banks.selectedBankId) || payable[0]?.id || ''

  const [step, setStep] = useState<1 | 2>(1)
  const [submittedForApproval, setSubmittedForApproval] = useState(false)
  /** Accepted, and still going through at the bank. */
  const [processing, setProcessing] = useState(false)
  const [receipt, setReceipt] = useState<ReceiptDetails | null>(null)
  const [error, setError] = useState('')
  /** A sent payment that got no answer: being looked up, or still not found. Blocks paying again meanwhile. */
  const [outcome, setOutcome] = useState<'none' | 'checking' | 'unknown'>('none')
  /** The payments already listed when the review opened, so only a new one can be taken for this payment. */
  const known = useRef<Promise<KnownIds>>(Promise.resolve(null))
  // Expense-account payouts ask "What is this transfer for?" (Expense / Purchase) before the form.
  const [purposeChosen, setPurposeChosen] = useState(false)

  const form = useForm<TransferValues>({
    resolver: zodResolver(transferSchema),
    defaultValues: { fromBankId: stateBank ?? defaultBank, bankCode: '', accountNumber: '', amount: '', categoryId: '', narration: '', pin: '', entryType: 'EXPENSE', split: false, items: [] },
  })
  const [watchedFrom, bankCode, accountNumber, amount, categoryId, narration, pin, entryType, split, items] = useWatch({ control: form.control, name: ['fromBankId', 'bankCode', 'accountNumber', 'amount', 'categoryId', 'narration', 'pin', 'entryType', 'split', 'items'] })
  const lines = useFieldArray({ control: form.control, name: 'items' })
  // The form may mount before the business has loaded; fall back to the selected account until one is picked.
  const fromBankId = allowedId(watchedFrom) || stateBank || defaultBank

  const bankList = useTransferBanks()
  const categories = useExpenseCategories()
  const recent = useRecentBeneficiaries(fromBankId || null)
  const enquiry = useBeneficiaryEnquiry(bankCode, accountNumber)
  const transfer = useTransfer()
  const initiate = useInitiateTransfer()

  const bankOptions = useMemo(() => (bankList.data ?? []).map(bank => ({ value: bank.code, label: bank.name })), [bankList.data])
  const bankName = bankOptions.find(option => option.value === bankCode)?.label ?? ''
  const fromBank = banks.banks.find(bank => bank.id === fromBankId) ?? null
  const isExpenseAccount = fromBank?.isExpenses === true
  // Splitting is for expense payouts that aren't plain transfers; the amount is then the lines' sum.
  const splitting = isExpenseAccount && split && entryType !== 'TRANSFER'
  const splitTotal = (items ?? []).reduce((sum, line) => sum + (Number(line.amount) || 0), 0)
  useEffect(() => {
    if (splitting) form.setValue('amount', splitTotal > 0 ? String(splitTotal) : '', { shouldValidate: form.formState.isSubmitted })
  }, [splitting, splitTotal, form])
  const fees = isExpenseAccount ? expenseTransferFees(amount) : walletTransferFees(amount)
  const availableBalance = balances.balances[fromBankId] ?? 0
  // Staff may pay from an account without being allowed to see its balance; the backend still checks it.
  const balanceHidden = balances.unreadable[fromBankId] === true
  const beneficiary = enquiry.data ?? null
  const fromLabel = fromBank ? `${fromBank.account_name || 'Account'} ${maskAccount(fromBank.account_number)}` : 'Select an account'

  const reset = () => {
    setPurposeChosen(false)
    form.reset({ fromBankId, bankCode: '', accountNumber: '', amount: '', categoryId: '', narration: '', pin: '', entryType: 'EXPENSE' as const, split: false, items: [] })
    setStep(1)
    setError('')
    setOutcome('none')
  }

  const next = async () => {
    form.setValue('fromBankId', fromBankId)
    const valid = await form.trigger([...TRANSFER_DETAIL_FIELDS])
    if (!valid) return
    if (!beneficiary?.name) { setError('Verify the beneficiary before continuing.'); return }
    if (!balances.loading && !balanceHidden && Number(amount) > availableBalance) { setError('Insufficient balance for this transfer.'); return }
    setError('')
    setSubmittedForApproval(false)
    setProcessing(false)
    known.current = isExpenseAccount ? (banks.businessId ? knownExpenseTransfers(banks.businessId) : Promise.resolve(null)) : knownWalletDebits(fromBankId)
    setStep(2)
  }

  const applyBeneficiary = (row: RecentBeneficiary) => {
    // Paid before? Fill bank + number; the name still comes from a fresh enquiry.
    const match = bankOptions.find(option => row.bankCode && option.value === row.bankCode)
    if (match) form.setValue('bankCode', match.value, { shouldValidate: true })
    form.setValue('accountNumber', row.accountNumber, { shouldValidate: true })
    setError('')
    setStep(1)
  }

  const finishDirect = (response: unknown, answered?: InitiatedTransfer) => {
    const amountValue = Number(amount)
    toast.success('Transfer successful')
    // The expense route answers with its charges / stamp_duty / total_debit; the wallet route doesn't, so it keeps the preview.
    const charged = answered?.hasFees ? { charges: answered.charges, stampDuty: answered.stampDuty, totalDebit: answered.totalDebit } : fees
    setReceipt({ amount: amountValue, ...charged, senderName: fromBank?.account_name, beneficiaryName: beneficiary?.name, beneficiaryAccount: accountNumber, beneficiaryBank: bankName, narration, transactionId: extractTransactionId(response) || answered?.reference, date: new Date().toISOString(), status: 'Completed' })
    reset()
  }

  const FAILED = 'This payment did not go through. Nothing was sent to the beneficiary.'
  const finishProcessing = () => {
    setProcessing(true)
    toast.info('Payment is processing', { description: 'The bank is completing it. Please don’t send it again.' })
    reset()
  }
  const finishWallet = (response: unknown, status: string) => {
    if (FAILED_STATUS.test(status)) { setOutcome('none'); setError(FAILED); form.setValue('pin', ''); return }
    if (PROCESSING_STATUS.test(status)) { finishProcessing(); return }
    finishDirect(response)
  }
  const finishExpense = (result: InitiatedTransfer) => {
    if (FAILED_STATUS.test(result.status)) { setOutcome('none'); setError(FAILED); form.setValue('pin', ''); return }
    if (PAID_STATUS.test(result.status)) { finishDirect(result, result); return }
    if (PROCESSING_STATUS.test(result.status)) { finishProcessing(); return }
    setSubmittedForApproval(true)
    toast.success('Payment submitted for approval')
    reset()
  }

  /** Find out what happened to a payment that got no answer, instead of calling it failed. */
  const confirmOutcome = async () => {
    setOutcome('checking')
    setError('')
    form.setValue('pin', '')
    const before = await known.current
    const sent = { amount: Number(amount), totalDebit: fees.totalDebit, accountNumber }
    if (isExpenseAccount) {
      const row = banks.businessId ? await findExpenseTransfer(before, banks.businessId, sent) : null
      if (row) { finishExpense({ status: row.status, reference: row.reference, charges: row.charges, stampDuty: row.stampDuty, totalDebit: row.totalDebit, hasFees: row.hasFees }); return }
    } else {
      const row = await findWalletTransfer(before, fromBankId, sent)
      if (row) { finishWallet({ transaction_id: row.reference }, row.status); return }
    }
    setOutcome('unknown')
  }

  const submit = () => {
    if (outcome !== 'none') return
    if (pin.length !== 4) { setError('Enter your 4-digit transaction PIN.'); return }
    if (!fromBankId) { toast.error('Select an account before transferring'); return }
    setError('')
    const onError = (failure: unknown) => { if (outcomeUnknown(failure)) { void confirmOutcome(); return } setError(errorMessage(failure, 'Transfer failed. Please try again.')); form.setValue('pin', '') }
    if (isExpenseAccount) {
      if (!banks.businessId) return
      const splitLines = splitting ? items.map(line => ({ categoryId: line.categoryId, name: line.name.trim(), amount: Number(line.amount) })) : undefined
      initiate.mutate({ businessId: banks.businessId, entryType, amount: Number(amount), accountNumber, bankCode, categoryId: splitting ? undefined : categoryId || undefined, items: splitLines, narration: narration || undefined, pin }, {
        onSuccess: finishExpense,
        onError,
      })
      return
    }
    transfer.mutate({ bankId: fromBankId, pin, ref: beneficiary?.ref ?? '', amount, narration, categoryId: categoryId || undefined }, { onSuccess: response => finishWallet(response, transferStatus(response)), onError })
  }

  return {
    /** Some account this login may pay from (lib/access-map: transfer, expenseTransfer). */
    canInitiate: payable.length > 0 || (banks.loading && (canWalletTransfer || canTransferExpenses)),
    /** Expense payouts show sink's estimate; the backend confirms the figures when the payout runs. */
    feesAreEstimate: isExpenseAccount,
    needsKyc: banks.needsKyc,
    step,
    register: form.register,
    errors: form.formState.errors,
    accounts: payable.map(bank => ({ value: bank.id, label: `${bank.account_name || 'Account'} ${maskAccount(bank.account_number)}${balances.unreadable[bank.id] ? '' : ` — ${money(balances.balances[bank.id] ?? 0)}`}` })),
    accountsLoading: banks.loading,
    fromBankId,
    setFromBank: (id: string) => form.setValue('fromBankId', id, { shouldValidate: true }),
    fromLabel,
    /** The paying account in full, so an expense account's number is visible where money leaves it. */
    fromAccount: fromBank ? { name: fromBank.account_name || 'Account', bank: fromBank.bank_name || 'Bank', number: fromBank.account_number ?? '', isExpense: isExpenseAccount } : null,
    available: balanceHidden ? 'Hidden' : money(availableBalance),
    availableLoading: balances.loading,
    isExpenseAccount,
    bank: { options: bankOptions, loading: bankList.isLoading, value: bankCode, name: bankName },
    setBankCode: (code: string) => { form.setValue('bankCode', code, { shouldValidate: true }); setError('') },
    accountNumber,
    setAccountNumber: (value: string) => { form.setValue('accountNumber', value.replace(/\D/g, '').slice(0, 10), { shouldValidate: value.length >= 10 }); setError('') },
    verifying: enquiry.isFetching,
    beneficiary,
    enquiryFailed: enquiry.isError && !enquiry.isFetching,
    recent: {
      rows: recent.data ?? [],
      loading: recent.isLoading,
      apply: applyBeneficiary,
      /** sink's "Recent recipient" picker: the label carries name, bank and number so search finds any of them. */
      options: (recent.data ?? []).map(row => ({ value: `${row.bankCode ?? row.bankName}-${row.accountNumber}`, label: `${row.accountName || 'Beneficiary'} · ${row.bankName} · ${row.accountNumber}` })),
      value: (() => { const row = (recent.data ?? []).find(item => item.accountNumber === accountNumber && (!item.bankCode || item.bankCode === bankCode)); return row ? `${row.bankCode ?? row.bankName}-${row.accountNumber}` : '' })(),
      applyKey: (key: string) => { const row = (recent.data ?? []).find(item => `${item.bankCode ?? item.bankName}-${item.accountNumber}` === key); if (row) applyBeneficiary(row) },
    },
    categories: (categories.data ?? []).map(category => ({ value: category.id, label: category.name })),
    /** Expense-account payouts: what the money is, and an optional split across categories. */
    entryType: {
      value: entryType,
      options: ENTRY_TYPES,
      hint: ENTRY_TYPES.find(item => item.value === entryType)?.hint ?? '',
      label: entryTypeLabel(entryType),
      set: (value: EntryType) => form.setValue('entryType', value),
      /** Expense-account payouts only: answered before the rest of the form shows. */
      needsAnswer: isExpenseAccount && !purposeChosen,
      answered: purposeChosen,
      choose: (value: 'EXPENSE' | 'PURCHASE') => { form.setValue('entryType', value); setPurposeChosen(true) },
      change: () => setPurposeChosen(false),
    },
    split: {
      allowed: isExpenseAccount && entryType !== 'TRANSFER',
      on: splitting,
      toggle: () => {
        if (splitting) { form.setValue('split', false); form.setValue('items', []); form.setValue('amount', ''); return }
        // Start from what's already typed: the single amount and category become the first line.
        form.setValue('split', true)
        form.setValue('items', [{ categoryId, name: '', amount }, { categoryId: '', name: '', amount: '' }])
      },
      rows: lines.fields.map((field, index) => ({
        ...field,
        categoryId: items?.[index]?.categoryId ?? field.categoryId,
        name: items?.[index]?.name ?? field.name,
        amount: items?.[index]?.amount ?? field.amount,
      })),
      add: () => lines.append({ categoryId: '', name: '', amount: '' }),
      remove: (index: number) => { if (lines.fields.length > 1) lines.remove(index) },
      canRemove: lines.fields.length > 1,
      total: money(splitTotal),
      errors: form.formState.errors.items,
      /** For the review step: each line with its category's name. */
      summary: splitting ? (items ?? []).map(line => ({ category: categories.data?.find(category => category.id === line.categoryId)?.name ?? 'Category', name: line.name.trim(), amount: money(Number(line.amount) || 0) })) : [],
    },
    amount: money(Number(amount) || 0),
    charges: money(fees.charges),
    stampDuty: fees.stampDuty ? money(fees.stampDuty) : '',
    total: money(fees.totalDebit || Number(amount) || 0),
    categoryName: categories.data?.find(category => category.id === categoryId)?.name ?? '',
    narration,
    pin,
    setPin: (value: string) => form.setValue('pin', value),
    error,
    next: () => { void next() },
    back: () => { setStep(1); setError('') },
    cancel: reset,
    submit,
    submitting: transfer.isPending || initiate.isPending || outcome === 'checking',
    outcome,
    checkAgain: () => { void confirmOutcome() },
    historyPath: isExpenseAccount ? paths.expenses : paths.transactions,
    submittedForApproval,
    processing,
    receipt,
    closeReceipt: () => setReceipt(null),
  }
}

export type TransferFlow = ReturnType<typeof useTransferFlow>
