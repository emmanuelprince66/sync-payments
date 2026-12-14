const withTrailingSlash = (url: string) => (url.endsWith('/') ? url : `${url}/`)

export const env = {
  apiBaseUrl: withTrailingSlash(import.meta.env.VITE_API_BASE_URL || '/api/v1/'),
  authMode: (import.meta.env.VITE_AUTH_MODE === 'mock' ? 'mock' : 'api') as 'api' | 'mock',
  /** Browser key for Geoapify address search (Shipbubble pickup). Optional: without it the form uses state/city pickers. */
  geoapifyKey: import.meta.env.VITE_GEOAPIFY_KEY?.trim() || '',
  /** The public creator site buyers see (sales pages, checkout): "View storefront" opens it in a new tab. */
  creatorSiteUrl: (import.meta.env.VITE_CREATOR_SITE_URL || 'https://creators.mycliq.ng').replace(/\/+$/, ''),
}
