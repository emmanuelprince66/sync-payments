import { ArrowRight, Check, CreditCard, Plus, ReceiptText, ShieldCheck, X } from 'lucide-react'
import type { Expense } from '@/api/expenses'
import { KitModal, KitMoneyField, KitTextarea } from '@/components/ui/KitExtras'
import { KitField, KitFormDate, KitSelect } from '@/components/ui/KitForm'
import { KitButton } from '@/components/ui/PaymentKit'
import { useBusinessCurrency } from '@/hooks/useCurrencySymbol'
import { cn } from '@/lib/cn'
import { useEffect, useRef, useState } from 'react'
import { ExpenseKindChooser, type ExpenseKind } from './ExpenseKindChooser'
import { useExpenseForm } from '../hooks/useExpenseForm'
import type { ExpenseDraft } from '../hooks/useExpensesPage'

const STEPS = [['1', 'Details'], ['2', 'Approval']]

type Form = ReturnType<typeof useExpenseForm>

/** Expense / Purchase / Transfer, with what each one counts toward. */
export function EntryTypePicker({ value, options, hint, onChange }: { value: string; options: Form['entryType']['options']; hint: string; onChange: (value: Form['entryType']['value']) => void }) {
  return <div>
    <p className="mb-1.5 text-[10px] font-extrabold">Type</p>
    <div role="radiogroup" aria-label="Entry type" className={cn('grid gap-1 rounded-xl bg-muted p-1', options.length === 2 ? 'grid-cols-2' : 'grid-cols-3')}>
      {options.map(option => {
        const active = option.value === value
        return <button key={option.value} type="button" role="radio" aria-checked={active} onClick={() => onChange(option.value)} className={cn('h-9 rounded-lg text-[11px] font-extrabold transition-colors', active ? 'bg-white text-brand shadow-sm' : 'text-muted-foreground hover:text-foreground')}>{option.label}</button>
      })}
    </div>
    <p className="mt-1.5 text-[10px] leading-4 text-muted-foreground">{hint}</p>
  </div>
}

function CategoryPicker({ form, index }: { form: Form; index: number }) {
  const optional = form.entryType.categoryOptional
  const adding = form.newCategory.openFor === index
  return <div className="min-w-0">
    <KitSelect label={optional ? 'Category (optional)' : 'Category'} error={form.errors.items?.[index]?.categoryId?.message} {...form.register(`items.${index}.categoryId`)}>
      <option value="">{form.categoriesLoading ? 'Loading categories…' : optional ? 'No category' : 'Select a category'}</option>
      {form.categories.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </KitSelect>
    {/* Not a nested <form>: Enter saves the category without submitting the entry. */}
    {adding
      ? <div className="mt-3 flex flex-col gap-2 rounded-xl border border-border bg-muted/40 p-3">
        <input autoFocus value={form.newCategory.value} onChange={event => form.newCategory.change(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); form.newCategory.save() } if (event.key === 'Escape') form.newCategory.cancel() }} placeholder="e.g. Fuel, Raw materials" aria-label="New category name" className="h-10 w-full rounded-lg border border-border bg-white px-3 text-xs font-bold outline-none focus:border-secondary"/>
        <div className="flex gap-2"><KitButton variant="secondary" onClick={form.newCategory.cancel} className="h-9 flex-1">Cancel</KitButton><KitButton onClick={form.newCategory.save} loading={form.newCategory.saving} className="h-9 flex-1">Add category</KitButton></div>
      </div>
      : <button type="button" onClick={() => form.newCategory.start(index)} className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-extrabold text-brand hover:underline"><Plus size={13}/>New category</button>}
  </div>
}

/**
 * Add expense: first Log Expense / Log Purchase (manual: nothing moves) or Wallet Transfer (opens the expense-account
 * transfer), then the two-step form for a manual entry, several lines at once. Editing goes straight to the form and
 * may switch between Expense and Purchase (Transfer only stays for an older entry already marked so).
 */
export function ExpenseForm({ draft, editing, onClose, onDone, onWalletTransfer, transferBlockedReason }: { draft: ExpenseDraft | null; editing: Expense | null; onClose: () => void; onDone: (message: string) => void; onWalletTransfer?: () => void; transferBlockedReason?: string }) {
  const form = useExpenseForm({ draft, editing, onDone })
  const { symbol } = useBusinessCurrency()
  const several = form.lines.rows.length > 1
  const [openLines, setOpenLines] = useState<string[]>([])
  const previousLineIds = useRef<string[]>([])
  useEffect(() => {
    const ids = form.lines.rows.map(row => row.id)
    const added = ids.filter(id => !previousLineIds.current.includes(id))
    setOpenLines(current => {
      if (previousLineIds.current.length === 0 && ids.length > 0) return [ids[0]]
      if (added.length > 0) return added
      const remaining = current.filter(id => ids.includes(id))
      return remaining.length === current.length ? current : remaining
    })
    previousLineIds.current = ids
  }, [form.lines.rows])
  // An invoice draft or an edit already knows what it is; a new entry starts at the three choices.
  const [kind, setKind] = useState<ExpenseKind | null>(editing || draft ? form.entryType.value as ExpenseKind : null)
  const pick = (next: ExpenseKind) => {
    if (next === 'WALLET_TRANSFER') { onWalletTransfer?.(); return }
    form.entryType.set(next)
    setKind(next)
  }
  const editOptions = form.entryType.options.filter(option => option.value !== 'TRANSFER' || editing?.entryType === 'TRANSFER')

  if (!kind) return <KitModal open onClose={onClose} title="Add expense" description="Record spend by hand, or pay it from your expense wallet." icon={<CreditCard size={16}/>} bodyClassName="" footer={<KitButton variant="secondary" onClick={onClose}>Cancel</KitButton>}>
    <ExpenseKindChooser onPick={pick} transferBlockedReason={onWalletTransfer ? transferBlockedReason : transferBlockedReason ?? 'Create an expense account to pay from first.'}/>
  </KitModal>

  return <KitModal
    open
    onClose={onClose}
    title={form.isEdit ? `Edit ${form.entryType.noun}` : form.entryType.value === 'PURCHASE' ? 'Log purchase' : 'Log expense'}
    description={form.isEdit ? 'Update or reclassify this entry before it is decided.' : form.fromInvoice ? 'Created from an invoice and ready for review.' : 'Recorded only: no money moves. It goes to the right approver.'}
    icon={<CreditCard size={16}/>}
    subheader={<div className="flex items-center gap-3 text-[10px] font-extrabold">
      {STEPS.map(([number, label], index) => <div key={label} className="flex flex-1 items-center gap-2">
        <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${form.step >= index + 1 ? 'bg-secondary text-secondary-foreground' : 'bg-muted text-muted-foreground'}`}>{form.step > index + 1 ? <Check size={12}/> : number}</span>
        <span className={form.step >= index + 1 ? 'text-foreground' : 'text-muted-foreground'}>{label}</span>
        {index === 0 && <span className="ml-auto h-px flex-1 bg-border"/>}
      </div>)}
    </div>}
    bodyClassName=""
    footer={<>
      <KitButton variant="secondary" onClick={form.step === 1 ? onClose : form.back}>{form.step === 1 ? 'Cancel' : 'Back'}</KitButton>
      {form.step === 1
        ? <KitButton onClick={() => void form.next()}>Continue to approval <ArrowRight size={14}/></KitButton>
        : <KitButton onClick={form.onSubmit} loading={form.submitting}>{form.isEdit ? 'Save changes' : 'Submit for approval'} <ArrowRight size={14}/></KitButton>}
    </>}
  >
    {form.step === 1
      ? <div className="flex flex-col gap-5 p-6">
        {form.isEdit
          ? <EntryTypePicker value={form.entryType.value} options={editOptions} hint={form.entryType.hint} onChange={form.entryType.set}/>
          : <div className="flex items-center justify-between gap-3 rounded-xl bg-muted px-3 py-2.5">
            <div className="min-w-0"><p className="text-xs font-extrabold">{form.entryType.value === 'PURCHASE' ? 'Log Purchase' : 'Log Expense'}</p><p className="mt-0.5 text-[10px] text-muted-foreground">{form.entryType.value === 'PURCHASE' ? 'Spent to buy goods to sell.' : 'Spent to run the business.'} Recorded only: no money moves.</p></div>
            <button type="button" onClick={() => setKind(null)} className="shrink-0 text-[11px] font-extrabold text-brand hover:underline">Change</button>
          </div>}

        <div className="flex flex-col gap-3">
          {form.lines.rows.map((row, index) => {
            const line = form.summary.lines[index]
            const expanded = !several || openLines.includes(row.id)
            const fields = <>
              <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
                <KitField label={form.entryType.value === 'PURCHASE' ? 'Item or supplier' : 'Merchant or payee'} placeholder={form.entryType.value === 'PURCHASE' ? 'e.g. Flour, 20 bags' : 'e.g. Delta Air Lines'} error={form.errors.items?.[index]?.name?.message} {...form.register(`items.${index}.name`)}/>
                <KitMoneyField label="Amount" symbol={symbol} error={form.errors.items?.[index]?.amount?.message} {...form.register(`items.${index}.amount`)}/>
              </div>
              <CategoryPicker form={form} index={index}/>
            </>
            return <div key={row.id} className={cn('flex flex-col gap-4', several && 'rounded-xl border border-border p-3')}>
              {several && <div className="flex items-center gap-2">
                <button type="button" aria-expanded={expanded} onClick={() => setOpenLines(current => current.includes(row.id) ? current.filter(id => id !== row.id) : [...current, row.id])} className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left">
                  <span className="flex min-w-0 flex-col"><span className="truncate text-xs font-extrabold text-foreground">{line?.name || `${form.entryType.value === 'PURCHASE' ? 'Purchase' : 'Expense'} ${index + 1}`}</span>{line?.category && <span className="truncate text-[10px] font-normal text-muted-foreground">{line.category}</span>}</span>
                  <span className="shrink-0 text-[11px] font-bold text-muted-foreground">{line?.amount}</span>
                </button>
                <button type="button" aria-label={`Remove ${form.entryType.value === 'PURCHASE' ? 'purchase' : 'expense'} ${index + 1}`} onClick={() => form.lines.remove(index)} className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-[#FFF0F0] hover:text-[#C72D34]"><X size={14}/></button>
              </div>}
              {expanded && <div className="flex flex-col gap-4">{fields}</div>}
            </div>
          })}
          {form.lines.canAdd && <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={form.lines.add} className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-secondary/50 px-3 py-2 text-[11px] font-extrabold text-brand hover:bg-accent"><Plus size={13}/>Add another {form.entryType.value === 'PURCHASE' ? 'purchase' : 'expense'}</button>
            {several && <p className="text-xs font-extrabold">Total {form.lines.total}</p>}
          </div>}
        </div>

        <KitFormDate control={form.control} name="date" label="Date" error={form.errors.date?.message}/>
        <KitTextarea label={several ? 'Note (shared by every item)' : 'Business purpose'} placeholder="What was this for?" {...form.register('note')}/>
        <div className="rounded-xl border border-dashed border-secondary/35 bg-accent/50 p-4 text-center opacity-70">
          <ReceiptText size={19} className="mx-auto text-brand"/>
          <p className="mt-2 text-[11px] font-extrabold">Receipt upload isn't available yet</p>
          <p className="mt-1 text-[9px] text-muted-foreground">Mention the receipt in the note for now.</p>
        </div>
      </div>
      : <div className="flex flex-col gap-5 p-6">
        <div className="rounded-2xl bg-[#FAFAFA] p-4">
          <div className="flex items-center justify-between gap-3"><p className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">Summary</p><span className="rounded-full bg-accent px-2.5 py-1 text-[9px] font-extrabold text-brand">{form.summary.type}</span></div>
          <div className="mt-3 flex flex-col gap-3">
            {form.summary.lines.map((line, index) => <div key={index} className="flex items-end justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-extrabold">{line.name}</p><p className="mt-1 truncate text-[10px] text-muted-foreground">{line.category} · {form.summary.account}</p></div><p className="shrink-0 text-sm font-extrabold">{line.amount}</p></div>)}
          </div>
          {form.summary.lines.length > 1 && <div className="mt-3 flex justify-between gap-3 border-t border-border pt-3"><span className="text-xs font-extrabold">Total</span><span className="text-xl font-extrabold">{form.summary.amount}</span></div>}
        </div>
        <div className="rounded-xl border border-[#E7D7AE] bg-[#FFF9EC] p-4"><div className="flex gap-3"><ShieldCheck size={17} className="shrink-0 text-[#8F5F00]"/><div><p className="text-xs font-extrabold text-foreground">{form.requiresApproval ? 'An approver signs this off' : 'Recorded for your books'}</p><p className="mt-1 text-[10px] leading-4 text-muted-foreground">Your approvers are set by your team's permissions, and each one sees this in their queue. Every action is recorded in the audit trail.</p></div></div></div>
      </div>}
  </KitModal>
}
