import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { errorMessage } from '@/api/auth'
import { useApproveExpense, useApproveTransfer, useRejectExpense, useRejectTransfer } from '@/api/expenses'
import { useCurrentBusinessId } from '@/api/business'
import { transferStatus } from '@/api/transactions'
import { expenseTransferStatus, FAILED_STATUS, outcomeUnknown, PROCESSING_STATUS } from '@/features/payments/confirmPayment'
import { paths } from '@/routes/paths'
import type { ApprovalItem } from '../approval-items'

type Mode = 'review' | 'approve' | 'reject'

/**
 * sink: classifyPinFault. The approve endpoints answer every PIN problem with a 400 and a sentence, and
 * "you have not set your PIN" needs the create-PIN flow rather than a cleared box.
 */
const pinFault = (message: string): 'not-set' | 'invalid' | null => {
  const text = message.toLowerCase()
  if (text.includes('not set') || text.includes('have not set')) return 'not-set'
  if (text.includes('pin')) return 'invalid'
  return null
}

/**
 * Deciding one request, as sink does it: Approve asks for the approver's transaction PIN (a payout is
 * dispatched; a logged expense is only signed off), Reject needs a reason the requester will see.
 */
export function useApprovalDecision() {
  const navigate = useNavigate()
  const [selected, setSelected] = useState<ApprovalItem | null>(null)
  const [mode, setMode] = useState<Mode>('review')
  const [pin, setPin] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [needsPin, setNeedsPin] = useState(false)
  const [checking, setChecking] = useState(false)
  const { businessId } = useCurrentBusinessId()

  const approveExpense = useApproveExpense()
  const approveTransfer = useApproveTransfer()
  const rejectExpense = useRejectExpense()
  const rejectTransfer = useRejectTransfer()

  const reset = () => { setMode('review'); setPin(''); setReason(''); setError(''); setNeedsPin(false) }
  const close = () => { setSelected(null); reset() }

  const onFailure = (failure: unknown) => {
    const message = errorMessage(failure, 'That did not go through. Please try again.')
    const fault = pinFault(message)
    setNeedsPin(fault === 'not-set')
    setError(fault === 'not-set' ? 'You have not set a transaction PIN yet. Create one, then approve.' : message)
    if (fault === 'invalid') setPin('')
  }

  const approved = (status: string) => {
    if (FAILED_STATUS.test(status)) { setError('This payout did not go through. Nothing was sent to the beneficiary.'); setPin(''); return }
    // 202 PROCESSING: approved, and the bank is still completing it.
    if (PROCESSING_STATUS.test(status)) toast.info('Approved. The payment is processing', { description: 'The bank is completing it. The list will show when it’s done.' })
    else toast.success('Transfer approved and sent')
    close()
  }

  /** An approval that got no answer: read the payout's own status before saying anything. */
  const confirmApproval = async (id: string) => {
    setChecking(true)
    setPin('')
    const status = businessId ? await expenseTransferStatus(businessId, id) : null
    setChecking(false)
    if (status && !FAILED_STATUS.test(status)) { approved(status); return }
    setError(status
      ? 'This payout did not go through. Nothing was sent to the beneficiary.'
      : 'We can’t confirm this yet, and it may have gone through. Close this and check its status in the list before approving again.')
  }

  const approve = () => {
    if (!selected) return
    if (pin.length !== 4) { setError('Enter your 4-digit transaction PIN.'); return }
    setError('')
    const options = { onError: onFailure }
    // sink's toasts: "approved and sent" for a payout, plain "approved" for a logged expense (nothing moves).
    if (selected.kind === 'transfer') approveTransfer.mutate({ id: selected.id, pin }, { onError: failure => { if (outcomeUnknown(failure)) void confirmApproval(selected.id); else onFailure(failure) }, onSuccess: response => approved(transferStatus(response)) })
    else approveExpense.mutate({ id: selected.id, pin }, { ...options, onSuccess: () => { toast.success('Expense approved'); close() } })
  }

  const reject = () => {
    if (!selected) return
    if (!reason.trim()) { setError('Say why, so whoever raised it knows what to fix.'); return }
    setError('')
    const input = { id: selected.id, reason: reason.trim() }
    const options = { onError: onFailure, onSuccess: () => { toast.success(selected.kind === 'transfer' ? 'Transfer rejected' : 'Expense rejected'); close() } }
    if (selected.kind === 'transfer') rejectTransfer.mutate(input, options)
    else rejectExpense.mutate(input, options)
  }

  return {
    selected,
    mode,
    pin,
    setPin,
    reason,
    setReason: (value: string) => { setReason(value); if (error) setError('') },
    error,
    needsPin,
    createPin: () => { close(); navigate(`${paths.accounts}?action=rules`) },
    open: (item: ApprovalItem) => { reset(); setSelected(item) },
    close,
    startApprove: () => { setError(''); setMode('approve') },
    startReject: () => { setError(''); setMode('reject') },
    back: () => { setMode('review'); setError(''); setNeedsPin(false) },
    approve,
    reject,
    submitting: checking || approveExpense.isPending || approveTransfer.isPending || rejectExpense.isPending || rejectTransfer.isPending,
  }
}

export type ApprovalDecision = ReturnType<typeof useApprovalDecision>
