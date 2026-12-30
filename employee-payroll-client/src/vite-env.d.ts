// Without this, Vite types unknown environment variables as "any".
interface ViteTypeOptions {
  strictImportMetaEnv: unknown
}

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
}
