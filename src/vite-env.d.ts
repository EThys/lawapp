/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_USE_API?: string
  readonly VITE_API_BASE?: string
  readonly VITE_AUTH_BASE?: string
  readonly VITE_API_URL?: string
  readonly VITE_AUTH_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare module 'vue' {
  export interface GlobalComponents {
    FontAwesomeIcon: (typeof import('@fortawesome/vue-fontawesome'))['FontAwesomeIcon']
  }
}

export {}
