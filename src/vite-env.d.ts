/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_AUTH_MODE?: "api" | "mock"
  readonly VITE_GEOAPIFY_KEY?: string
  readonly VITE_CREATOR_SITE_URL?: string
  readonly VITE_IDEMPOTENCY_KEYS?: string
}
interface ImportMeta { readonly env: ImportMetaEnv }
