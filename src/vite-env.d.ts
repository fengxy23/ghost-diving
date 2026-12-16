/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
  /** Admin email (write access). Prefer this; falls back to VITE_SITE_EMAIL. */
  readonly VITE_ADMIN_EMAIL?: string
  /** @deprecated Prefer VITE_ADMIN_EMAIL — still used as admin email fallback. */
  readonly VITE_SITE_EMAIL?: string
  /**
   * Shared visitor account email. Its password is the club visitor password.
   * Create this Auth user once in Supabase; keep public sign-up disabled.
   */
  readonly VITE_VISITOR_EMAIL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
