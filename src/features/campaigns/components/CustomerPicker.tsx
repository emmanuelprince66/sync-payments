import { useState } from 'react'
import { useCustomers } from '@/api/customers'
import { KitButton } from '@/components/ui/PaymentKit'
import { Skeleton } from '@/components/ui/Skeleton'

export function CustomerPicker({ selected, onChange }: { selected: string[]; onChange: (ids: string[]) => void }) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const query = useCustomers({ page, limit: 20, search })
  const customers = query.data?.customers ?? []
  const allVisibleSelected = customers.length > 0 && customers.every(customer => selected.includes(customer.id))
  const selectVisible = () => onChange(allVisibleSelected
    ? selected.filter(id => !customers.some(customer => customer.id === id))
    : [...new Set([...selected, ...customers.map(customer => customer.id)])])

  return <section className="rounded-xl border border-border p-3">
    <div className="flex items-center justify-between gap-3">
      <div><h3 className="text-xs font-extrabold">Customers</h3><p className="mt-1 text-[10px] text-muted-foreground">{selected.length} selected</p></div>
      <KitButton type="button" variant="ghost" className="px-2 py-1.5 text-[10px]" disabled={!customers.length} onClick={selectVisible}>{allVisibleSelected ? 'Clear page' : 'Select page'}</KitButton>
    </div>
    <input type="search" value={search} onChange={event => { setSearch(event.target.value); setPage(1) }} placeholder="Search customers" aria-label="Search customers" className="mt-3 h-9 w-full rounded-lg border border-border bg-[#FAFAFA] px-3 text-xs outline-none focus:border-secondary"/>
    {query.isLoading ? <Skeleton className="mt-3 h-24 rounded-lg"/>
      : query.isError ? <p role="alert" className="mt-3 text-xs font-bold text-[#C72D34]">Could not load customers.</p>
        : customers.length ? <div className="mt-3 max-h-48 space-y-1 overflow-y-auto">{customers.map(customer => <label key={customer.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 hover:bg-muted">
          <input type="checkbox" checked={selected.includes(customer.id)} onChange={event => onChange(event.target.checked ? [...selected, customer.id] : selected.filter(id => id !== customer.id))}/>
          <span className="min-w-0 flex-1 truncate text-xs font-bold">{customer.name || customer.email || customer.phone}</span>
          <span className="max-w-[40%] truncate text-[10px] text-muted-foreground">{customer.phone}</span>
        </label>)}</div>
          : <p className="mt-3 text-xs text-muted-foreground">{search ? 'No customers match your search.' : 'No customers available.'}</p>}
    {query.data && query.data.pages > 1 && <div className="mt-3 flex items-center justify-between border-t border-border pt-2 text-[10px]"><span>{query.data.total} customers</span><div className="flex items-center gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage(current => current - 1)} className="font-bold disabled:opacity-40">Previous</button><span>{page} / {query.data.pages}</span><button type="button" disabled={page >= query.data.pages} onClick={() => setPage(current => current + 1)} className="font-bold disabled:opacity-40">Next</button></div></div>}
  </section>
}
