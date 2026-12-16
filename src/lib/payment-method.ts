/** How a payment was made, as merchants think of it. '' when the transaction doesn't say. */
export type PaymentMethod = 'CARD' | 'TRANSFER' | 'ONLINE' | ''

const LABELS: Record<PaymentMethod, string> = { CARD: 'Card', TRANSFER: 'Bank transfer', ONLINE: 'Online', '': '—' }
export const paymentMethodLabel = (method: PaymentMethod) => LABELS[method]

const ONLINE = /^(ONLINE|OUTSTORE|WEB|CHECKOUT)/
const CARD = /CARD|POS|TERMINAL/
const BANK = /TRANSFER|BANK|NIP|NIBSS/

/**
 * The wallet's `mode` says where a sale happened (STORE, OUTSTORE), not how it was paid, so "Store" used to be shown
 * as a payment source. This reads the method from what a row does carry: the backend's own payment_method (CARD, BANK, ONLINE) if it sends
 * one, then the mode, then the rest. Money leaving the wallet is always a bank transfer, and so is money that came
 * from a named bank account. Anything still unclear stays '' rather than guessing.
 */
export const paymentMethodOf = (trx: { method?: string; mode: string; type: string; description: string; accountNumber: string; bankName: string }): PaymentMethod => {
  const mode = trx.mode.toUpperCase()
  for (const text of [(trx.method ?? '').toUpperCase(), mode]) {
    if (CARD.test(text)) return 'CARD'
    if (BANK.test(text)) return 'TRANSFER'
    if (ONLINE.test(text)) return 'ONLINE'
  }
  if (trx.type === 'DEBIT') return 'TRANSFER'
  if (/\b(CARD|POS|TERMINAL)\b/.test(trx.description.toUpperCase())) return 'CARD'
  return trx.accountNumber && trx.bankName ? 'TRANSFER' : ''
}
