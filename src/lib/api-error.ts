/**
 * The first readable message in an API error body (sink-inventory's lib/apiError firstApiError).
 *
 * The backend answers in two shapes: { message: "..." } and DRF's field dictionary, where the text is a level
 * down inside a list, e.g. { business_type: ["business_type is required for corporate account ..."] }.
 * Reading only message/error turned the second kind into "Request failed (400)", leaving people at a form that
 * looks complete with no idea which field was rejected.
 */

/** Wrappers the real errors sit inside. */
const WRAPPERS = ['details', 'payload', 'errors', 'data']
const SKIP = ['message', 'error', 'detail', 'status_code', 'status', 'success', ...WRAPPERS]

const isPlainObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/** A server error page (HTML) or a stack trace is not a message anyone should read. */
const readable = (text: string) => {
  const trimmed = text.trim()
  return trimmed && trimmed.length <= 300 && !/^<|<html|<!doctype/i.test(trimmed) ? trimmed : ''
}

/** Field keys read as words: "business_type" → "Business type". */
const fieldLabel = (key: string) => {
  const words = key.replace(/[_-]+/g, ' ').trim()
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : ''
}

/**
 * DRF's stock sentences. They are true of some field but don't say which, and the backend copies the first one up
 * into `message`: { message: "This field is required.", payload: { handle: ["This field is required."] } }.
 */
const STOCK: [RegExp, string][] = [
  [/^this field is required\.?$/i, 'is required'],
  [/^this field may not be (blank|null|empty)\.?$/i, 'can’t be empty'],
  [/^this (field|value) must be unique\.?$/i, 'is already in use'],
  [/^(a valid (number|integer|boolean) is required|enter a valid value|invalid value|not a valid string)\.?$/i, 'isn’t valid'],
]
const stockEnding = (text: string) => STOCK.find(([pattern]) => pattern.test(text.trim()))?.[1]
const VAGUE = /^(bad request|error|failed|invalid input\.?|validation (error|failed)\.?)$/i

/** "Phone" + "This field is required." → "Phone is required"; other text keeps its own words: "Phone: …". */
export const fieldSentence = (label: string, text: string) => {
  const ending = stockEnding(text)
  return ending ? `${label} ${ending}` : `${label}: ${text}`
}

export type FieldError = { field: string; text: string }

/** Every field the server rejected, with the server's words for each. */
export const fieldErrors = (body: unknown, depth = 0): FieldError[] => {
  if (depth > 6) return []
  if (Array.isArray(body)) return body.flatMap(entry => (isPlainObject(entry) ? fieldErrors(entry, depth + 1) : []))
  if (!isPlainObject(body)) return []
  const found: FieldError[] = []
  for (const [key, value] of Object.entries(body)) {
    if (WRAPPERS.includes(key)) { found.push(...fieldErrors(value, depth + 1)); continue }
    if (SKIP.includes(key) || key === 'non_field_errors') continue
    const first = Array.isArray(value) ? value.find(entry => typeof entry === 'string') : undefined
    if (typeof first === 'string' && readable(first)) found.push({ field: key, text: readable(first) })
    else if (typeof value === 'object') found.push(...fieldErrors(value, depth + 1))
  }
  return found
}

export const firstApiError = (body: unknown, fallback: string, depth = 0): string => {
  if (typeof body === 'string') return readable(body) || fallback
  if (depth > 6 || !body) return fallback

  if (Array.isArray(body)) {
    for (const entry of body) {
      const found = firstApiError(entry, '', depth + 1)
      if (found) return found
    }
    return fallback
  }
  if (!isPlainObject(body)) return fallback

  // A message the server wrote for display wins over a field error, unless it is a stock sentence naming no field.
  let vague = ''
  for (const key of ['message', 'error', 'detail']) {
    const value = body[key]
    if (typeof value !== 'string' || !readable(value)) continue
    if (!stockEnding(value) && !VAGUE.test(value.trim())) return readable(value)
    vague ||= readable(value)
  }
  if (vague) {
    const fields = fieldErrors(body)
    if (fields.length) return fields.slice(0, 3).map(({ field, text }) => fieldSentence(fieldLabel(field), text)).join('. ')
  }
  for (const key of WRAPPERS) {
    if (key in body) {
      const found = firstApiError(body[key], '', depth + 1)
      if (found) return found
    }
  }
  // Any field: { phone: ["This field may not be blank."] } → "Phone can’t be empty"
  for (const [key, value] of Object.entries(body)) {
    if (SKIP.includes(key)) continue
    const found = firstApiError(value, '', depth + 1)
    if (!found) continue
    // non_field_errors is DRF's bucket for whole-form errors: no field to name.
    const label = key === 'non_field_errors' ? '' : fieldLabel(key)
    return label && !found.toLowerCase().includes(key.toLowerCase().replace(/_/g, ' ')) && !found.toLowerCase().includes(key.toLowerCase()) ? fieldSentence(label, found) : found
  }
  return vague || fallback
}

/** What to say when the server gave no usable message: what happened and what to do, never a bare status code. */
export const statusMessage = (status: number) => {
  if (status === 401) return 'Your session has ended. Please log in again.'
  if (status === 403) return 'You don’t have permission to do this. Ask the business owner for access.'
  if (status === 404) return 'We couldn’t find what you were looking for. It may have been removed.'
  if (status === 413) return 'That file is too large. Try a smaller one.'
  if (status === 429) return 'Too many attempts. Wait a minute and try again.'
  if (status >= 500) return 'Something went wrong on our side. Please try again in a few minutes.'
  return 'We couldn’t complete that. Check your details and try again.'
}

export const OFFLINE_MESSAGE = 'You’re offline, so nothing was sent. Check your internet connection and try again.'
export const NETWORK_MESSAGE = 'We couldn’t reach MyCliq Pay. Check your internet connection and try again.'
export const UNCONFIRMED_MESSAGE = 'We didn’t get an answer, so this may have gone through. Please check before doing it again.'

/**
 * A request that changes something was sent but never properly answered (dropped connection, gateway timeout).
 * It may well have worked, so it must never be reported as a failure or followed by "try again".
 */
export class UnconfirmedError extends Error {
  constructor(options?: ErrorOptions) {
    super(UNCONFIRMED_MESSAGE, options)
    this.name = 'UnconfirmedError'
  }
}

const isWrite = (method?: string) => Boolean(method) && !/^(GET|HEAD)$/i.test(method as string)

/** A proxy that gave up waiting (502/503/504) says nothing about whether the work was done. */
export const unansweredWrite = (method: string | undefined, status: number) => isWrite(method) && status >= 502 && status <= 504

/** fetch that fails with a sentence people understand instead of "Failed to fetch" / "Load failed". */
export const friendlyFetch = async (input: string, init?: RequestInit) => {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new Error(OFFLINE_MESSAGE)
  try {
    return await fetch(input, init)
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    if (isWrite(init?.method)) throw new UnconfirmedError({ cause: error })
    throw new Error(NETWORK_MESSAGE, { cause: error })
  }
}
