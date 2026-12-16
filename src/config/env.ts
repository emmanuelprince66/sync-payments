const withTrailingSlash = (url: string) => (url.endsWith('/') ? url : `${url}/`)

export const env = {
  apiBaseUrl: withTrailingSlash(import.meta.env.VITE_API_BASE_URL || '/api/v1/'),
  authMode: (import.meta.env.VITE_AUTH_MODE === 'mock' ? 'mock' : 'api') as 'api' | 'mock',
  /** Browser key for Geoapify address search (Shipbubble pickup). Optional: without it the form uses state/city pickers. */
  geoapifyKey: import.meta.env.VITE_GEOAPIFY_KEY?.trim() || '',
  /**
   * Payments carry an Idempotency-Key header, so one payment can never run twice. A browser may only send it across
   * sites when the API lists it in CORS_ALLOW_HEADERS; otherwise the payment itself is blocked. So it is automatic
   * where the API is on our own origin (Netlify, local dev) and needs VITE_IDEMPOTENCY_KEYS=on elsewhere (cPanel).
   */
  idempotencyKeys: !/^https?:/i.test(import.meta.env.VITE_API_BASE_URL || '') || import.meta.env.VITE_IDEMPOTENCY_KEYS === 'on',
  /** The public creator site buyers see (sales pages, checkout): "View storefront" opens it in a new tab. */
  creatorSiteUrl: (import.meta.env.VITE_CREATOR_SITE_URL || 'https://creators.mycliq.ng').replace(/\/+$/, ''),
}
