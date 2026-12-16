import { env } from '@/config/env'

const randomId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`)

/**
 * A fresh key for one payment attempt. Every press of Pay is a new attempt (a corrected PIN changes the payload, and
 * the API refuses a key reused with a different one), while anything that repeats the same request under us, such as
 * a proxy or the browser, keeps the key and is answered without paying again.
 */
export const idempotencyHeader = (): Record<string, string> => (env.idempotencyKeys ? { 'Idempotency-Key': randomId() } : {})
