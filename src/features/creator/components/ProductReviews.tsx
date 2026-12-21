import { Check, EyeOff, Loader2, MessageSquareText, Star } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { toast } from 'sonner'
import { useProductTestimonials, useSetTestimonial, type Testimonial, type TestimonialStatus } from '@/api/creator'
import { KitEmpty, KitFilterPills } from '@/components/ui/KitExtras'
import { KitButton } from '@/components/ui/PaymentKit'
import { cn } from '@/lib/cn'
import { initials } from '@/lib/format'

type ReviewFilter = 'ALL' | TestimonialStatus

const STATUS: Record<TestimonialStatus, { label: string; tone: string }> = {
  PENDING: { label: 'Waiting', tone: 'bg-[#FFF3DF] text-[#9A5B00]' },
  APPROVED: { label: 'Approved', tone: 'bg-[#E8F7EF] text-[#187A42]' },
  HIDDEN: { label: 'Hidden', tone: 'bg-[#F1F1F1] text-muted-foreground' },
}

const EMPTY: Record<ReviewFilter, string> = {
  ALL: 'No reviews yet',
  PENDING: 'No reviews waiting',
  APPROVED: 'No approved reviews',
  HIDDEN: 'No hidden reviews',
}

const day = (iso: string) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '')

/** Buyers' reviews of one product, for its creator to approve or hide. Only approved ones show on the public page. */
export function ProductReviews({ productId, collecting, onEdit }: { productId: string; collecting: boolean; onEdit: () => void }) {
  const reviews = useProductTestimonials(productId)
  const setStatus = useSetTestimonial(productId)
  const [filter, setFilter] = useState<ReviewFilter>('ALL')
  // "2 reviews waiting" on the products list links here with #reviews.
  const section = useRef<HTMLElement>(null)
  const { hash } = useLocation()
  useEffect(() => { if (hash === '#reviews' && !reviews.isLoading) section.current?.scrollIntoView({ block: 'center' }) }, [hash, reviews.isLoading])
  const all = reviews.data ?? []
  const count = (status: TestimonialStatus) => all.filter(review => review.status === status).length
  const waiting = count('PENDING')
  // Waiting ones first; the backend's order otherwise.
  const rows = all.filter(review => filter === 'ALL' || review.status === filter)
    .sort((a, b) => Number(b.status === 'PENDING') - Number(a.status === 'PENDING'))

  const change = (review: Testimonial, status: 'APPROVED' | 'HIDDEN') => setStatus.mutate({ id: review.id, status }, {
    onSuccess: () => toast.success(status === 'APPROVED' ? 'Review approved' : 'Review hidden', { description: status === 'APPROVED' ? 'It now shows on your product page.' : 'It won’t show on your product page.' }),
    onError: error => toast.error('Couldn’t update that review', { description: error.message }),
  })

  return <section ref={section} aria-label="Reviews" className="overflow-hidden rounded-2xl border border-border bg-white">
    <div className="flex flex-col gap-3 border-b border-border p-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-extrabold">Reviews</h2>
          {waiting > 0 && <span className="rounded-full bg-[#FFF3DF] px-2 py-0.5 text-[10px] font-extrabold text-[#9A5B00]">{waiting} waiting for you</span>}
        </div>
        <p className="mt-0.5 text-[11px] text-muted-foreground">Approve a review to show it on your product page</p>
      </div>
      {all.length > 0 && <div className="no-scrollbar flex gap-2 overflow-x-auto"><KitFilterPills<ReviewFilter> value={filter} onChange={setFilter} options={[
        { value: 'ALL', label: `All (${all.length})` },
        { value: 'PENDING', label: `Waiting (${waiting})` },
        { value: 'APPROVED', label: `Approved (${count('APPROVED')})` },
        { value: 'HIDDEN', label: `Hidden (${count('HIDDEN')})` },
      ]}/></div>}
    </div>

    {reviews.isLoading
      ? <div className="grid min-h-[160px] place-items-center text-muted-foreground"><Loader2 size={20} className="animate-spin"/></div>
      : reviews.isError && !reviews.data
        ? <KitEmpty className="py-12" icon={<MessageSquareText size={18}/>} title="We couldn’t load the reviews" note={reviews.error.message} action={<KitButton variant="secondary" disabled={reviews.isFetching} onClick={() => void reviews.refetch()}>Try again</KitButton>}/>
        : !rows.length
          ? !all.length && !collecting
            ? <KitEmpty className="py-12" icon={<MessageSquareText size={18}/>} title="Reviews are turned off" note="Turn on customer comments in the Testimonials step to collect reviews." action={<KitButton variant="secondary" onClick={onEdit}>Edit product</KitButton>}/>
            : <KitEmpty className="py-12" icon={<MessageSquareText size={18}/>} title={EMPTY[filter]} note={all.length ? 'Try another filter.' : 'When a buyer leaves a review, it will show up here for you to approve.'}/>
          : <ul className="divide-y divide-border">
            {rows.map(review => {
              const busy = setStatus.isPending && setStatus.variables.id === review.id
              return <li key={review.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:px-5">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-[9px] font-extrabold text-brand">{initials(review.name)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <b className="text-xs [overflow-wrap:anywhere]">{review.name}</b>
                      <span className={cn('rounded-full px-2 py-0.5 text-[9px] font-extrabold', STATUS[review.status].tone)}>{STATUS[review.status].label}</span>
                    </div>
                    <p className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground">
                      <span role="img" aria-label={`${review.rating} out of 5 stars`} className="inline-flex gap-0.5 text-[#F5A623]">{Array.from({ length: 5 }, (_, index) => <Star key={index} size={12} fill={index < Math.round(review.rating) ? 'currentColor' : 'none'}/>)}</span>
                      {day(review.createdAt)}
                    </p>
                    <p className="mt-2 whitespace-pre-line text-xs leading-5 [overflow-wrap:anywhere]">{review.comment}</p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2 pl-11 sm:pl-0">
                  {review.status !== 'APPROVED' && <KitButton disabled={setStatus.isPending} onClick={() => change(review, 'APPROVED')}>{busy && setStatus.variables.status === 'APPROVED' ? <Loader2 size={13} className="animate-spin"/> : <Check size={13}/>}Approve</KitButton>}
                  {review.status !== 'HIDDEN' && <KitButton variant="secondary" disabled={setStatus.isPending} onClick={() => change(review, 'HIDDEN')}>{busy && setStatus.variables.status === 'HIDDEN' ? <Loader2 size={13} className="animate-spin"/> : <EyeOff size={13}/>}Hide</KitButton>}
                </div>
              </li>
            })}
          </ul>}
  </section>
}
