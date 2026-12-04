import { toast } from 'sonner'

/** Actions whose screens aren't built yet say so, instead of doing nothing. */
export const comingSoon = (what: string) => toast.info(`${what} is coming soon`, { id: `soon-${what}`, description: 'This part of Create & sell is being built.' })
