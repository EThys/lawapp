import { TOKEN_KEY, REFRESH_TOKEN_KEY } from '@/config/features'
import { apiPath, authPath, v1Path, rootPath } from '@/config/api'
import {
  genericActionFailedMessage,
  networkUnreachableMessage,
  resourceNotFoundMessage,
  sanitizeUserFacingError,
  serviceBusyMessage,
} from '@/utils/userFacingErrors'

export interface HttpError extends Error {
  status?: number
  data?: unknown
}

export interface FetchOptions extends Omit<RequestInit, 'body'> {
  body?: unknown
  skipAuth?: boolean
}

async function parseBody(res: Response): Promise<unknown> {
  const text = await res.text()
  if (!text) return null
  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

export type LawAppHttpLogEntry = {
  at: string
  method: string
  url: string
  status?: number
}

declare global {
  interface Window {
    /** Dernières requêtes fetch LawApp50 (dev) - tapez `lawappNetwork()` dans la console. */
    __lawappHttpLog?: LawAppHttpLogEntry[]
    lawappNetwork?: () => LawAppHttpLogEntry[]
  }
}

function pushHttpLog(entry: LawAppHttpLogEntry) {
  if (!import.meta.env.DEV || typeof window === 'undefined') return
  const log = window.__lawappHttpLog ?? []
  log.push(entry)
  if (log.length > 80) log.shift()
  window.__lawappHttpLog = log
}

function logRequest(method: string, url: string) {
  if (import.meta.env.DEV) {
    pushHttpLog({ at: new Date().toISOString(), method, url })
    console.info(`[LawApp50 HTTP] ${method} ${url}`)
  }
}

function logResponse(method: string, url: string, status: number, data?: unknown) {
  if (import.meta.env.DEV) {
    const log = window.__lawappHttpLog
    const last = log?.[log.length - 1]
    if (last && last.method === method && last.url === url && last.status == null) {
      last.status = status
    } else {
      pushHttpLog({ at: new Date().toISOString(), method, url, status })
    }
    if (status >= 400) {
      console.warn(`[LawApp50 HTTP] ${status} ${method} ${url}`, data)
    } else {
      console.info(`[LawApp50 HTTP] ${status} ${method} ${url}`)
    }
  }
}

export const ACCOUNT_DEACTIVATED_FLAG = 'lawapp_account_deactivated'

function apiErrorCode(data: unknown): string {
  if (!data || typeof data !== 'object') return ''
  const code = (data as { code?: unknown }).code
  return typeof code === 'string' ? code.trim().toUpperCase() : ''
}

export function clearLocalSessionTokens() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(REFRESH_TOKEN_KEY)
  localStorage.removeItem('lawapp_user')
}

function redirectToLoginAfterDeactivation() {
  clearLocalSessionTokens()
  try {
    sessionStorage.setItem(ACCOUNT_DEACTIVATED_FLAG, '1')
  } catch {
    /* ignore */
  }
  if (typeof window === 'undefined') return
  const target =
    '/login?message=' +
    encodeURIComponent('Compte désactivé. Reconnectez-vous pour le réactiver.')
  if (!window.location.pathname.startsWith('/login')) {
    window.location.assign(target)
  }
}

function buildHeaders(options: FetchOptions): Headers {
  const headers = new Headers(options.headers)
  if (import.meta.env.DEV) {
    headers.set('X-LawApp-Client', '1')
  }
  if (!headers.has('Accept')) headers.set('Accept', 'application/json')
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  if (options.body != null && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (!options.skipAuth) {
    const token = localStorage.getItem(TOKEN_KEY)
    if (token) headers.set('Authorization', `Bearer ${token}`)
  }
  return headers
}

function encodeBody(body: unknown): BodyInit | undefined {
  if (body == null) return undefined
  if (typeof FormData !== 'undefined' && body instanceof FormData) return body
  return JSON.stringify(body)
}

async function tryRefreshToken(): Promise<boolean> {
  const refresh = localStorage.getItem(REFRESH_TOKEN_KEY)
  if (!refresh) return false
  try {
    const url = apiPath('protected/token/refresh')
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ refreshToken: refresh }),
    })
    const data = (await parseBody(res)) as {
      accessToken?: string
      refreshToken?: string
      token?: string
      code?: string
      message?: string
    } | null
    if (res.status === 403 && apiErrorCode(data) === 'ACCOUNT_DEACTIVATED') {
      redirectToLoginAfterDeactivation()
      return false
    }
    if (!res.ok || !data) return false
    const accessToken = data.accessToken ?? data.token
    if (!accessToken) return false
    localStorage.setItem(TOKEN_KEY, accessToken)
    if (data.refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, data.refreshToken)
    return true
  } catch {
    return false
  }
}

export async function httpFetch<T>(url: string, options: FetchOptions = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase()
  const { body, skipAuth, headers: _h, ...rest } = options

  const run = async (retry: boolean): Promise<T> => {
    logRequest(method, url)
    let res: Response
    try {
      res = await fetch(url, {
        ...rest,
        method,
        headers: buildHeaders(options),
        body: encodeBody(body),
      })
    } catch (networkErr) {
      if (import.meta.env.DEV) {
        console.error(`[LawApp50 HTTP] network fail ${method} ${url}`, networkErr)
      }
      const err = new Error(
        networkErr instanceof Error ? networkErr.message : 'Failed to fetch',
      ) as HttpError
      throw err
    }
    const data = await parseBody(res)
    logResponse(method, url, res.status, data)

    if (
      (res.status === 403 || res.status === 401) &&
      apiErrorCode(data) === 'ACCOUNT_DEACTIVATED'
    ) {
      redirectToLoginAfterDeactivation()
      const err = new Error('ACCOUNT_DEACTIVATED') as HttpError
      err.status = res.status
      err.data = data
      throw err
    }

    if (res.status === 401 && !skipAuth && !retry) {
      const refreshed = await tryRefreshToken()
      if (refreshed) return run(true)
      clearLocalSessionTokens()
    }

    if (!res.ok) {
      const err = new Error('HTTP error') as HttpError
      err.status = res.status
      err.data = data
      throw err
    }

    return data as T
  }

  return run(false)
}

export function extractApiError(e: unknown): string {
  const err = e as HttpError & {
    response?: { data?: { message?: string; error?: string; code?: string }; status?: number }
    message?: string
  }
  const data = (err.data ?? err.response?.data) as
    | {
        message?: string
        error?: string
        code?: string
        errors?: string[] | Record<string, string>
      }
    | undefined
  const code = (data?.code ?? '').toString().trim().toUpperCase()
  if (code === 'ACCOUNT_DEACTIVATED' || err.message === 'ACCOUNT_DEACTIVATED') {
    return 'Compte désactivé. Reconnectez-vous pour le réactiver.'
  }
  if (code === 'PUBLISH_FORBIDDEN') {
    return (
      data?.message?.trim() ||
      'Seuls les partenaires et les administrateurs peuvent publier.'
    )
  }
  if (code === 'EVALUATION_CLOSED') {
    return data?.message?.trim() || "Cette évaluation n'est plus visible."
  }
  if (code === 'GOOGLE_TOKEN_INVALID') {
    return data?.message?.trim() || 'Connexion Google invalide. Réessayez.'
  }
  if (Array.isArray(data?.errors) && data.errors.length) {
    return sanitizeUserFacingError(data.errors.join(' '))
  }
  if (data?.errors && typeof data.errors === 'object' && !Array.isArray(data.errors)) {
    const msgs = Object.values(data.errors).filter(Boolean)
    if (msgs.length) return sanitizeUserFacingError(msgs.join(' '))
  }
  const raw = data?.message ?? data?.error ?? err.message
  const networkFail =
    !raw ||
    raw === 'HTTP error' ||
    /failed to fetch/i.test(raw) ||
    /networkerror/i.test(raw) ||
    /load failed/i.test(raw) ||
    /network request failed/i.test(raw)

  if (networkFail) {
    if (err.status === 400) return 'Requête invalide. Vérifiez les champs du formulaire.'
    if (err.status === 401) return 'Session expirée ou non autorisée. Reconnectez-vous.'
    if (err.status === 403) return 'Accès refusé.'
    if (err.status === 404) return resourceNotFoundMessage()
    if (err.status === 409) return 'Ce compte existe déjà.'
    if (err.status && err.status >= 500) return serviceBusyMessage()
    return networkUnreachableMessage()
  }
  if (/internal server error/i.test(raw) || (err.status && err.status >= 500 && /HTTP error/i.test(raw))) {
    return serviceBusyMessage()
  }
  if (/invalid credentials/i.test(raw)) return 'Identifiant ou mot de passe incorrect.'
  if (/invalid or missing jwt/i.test(raw)) return 'Session expirée. Reconnectez-vous.'
  if (
    /numero n.?est pas valide/i.test(raw) ||
    /taille du num[eé]ro/i.test(raw) ||
    /phone.*(length|size|taille)/i.test(raw)
  ) {
    return 'Numéro de téléphone invalide pour Mobile Money (format attendu : 243 + 9 chiffres).'
  }
  if (/bad request/i.test(raw)) {
    return 'Publication refusée (400). Vérifiez dates, questions et bonne réponse QCM, puis réessayez.'
  }
  if (/format de requ.?te json invalide/i.test(raw)) {
    return 'Publication refusée : format des questions incorrect. Rechargez la page (Ctrl+F5) puis réessayez.'
  }
  return sanitizeUserFacingError(typeof raw === 'string' ? raw : genericActionFailedMessage())
}

export async function apiGet<T>(path: string, skipAuth = false): Promise<T> {
  return httpFetch<T>(apiPath(path), { method: 'GET', skipAuth })
}

export async function apiPost<T>(path: string, body?: unknown, skipAuth = false): Promise<T> {
  return httpFetch<T>(apiPath(path), { method: 'POST', body, skipAuth })
}

export async function apiPut<T>(path: string, body?: unknown, skipAuth = false): Promise<T> {
  return httpFetch<T>(apiPath(path), { method: 'PUT', body, skipAuth })
}

export async function apiDelete<T>(path: string, skipAuth = false): Promise<T> {
  return httpFetch<T>(apiPath(path), { method: 'DELETE', skipAuth })
}

export async function authGet<T>(path: string): Promise<T> {
  return httpFetch<T>(authPath(path), { method: 'GET', skipAuth: true })
}

export async function authPost<T>(path: string, body?: unknown): Promise<T> {
  return httpFetch<T>(authPath(path), { method: 'POST', body, skipAuth: true })
}

export async function v1Get<T>(path: string): Promise<T> {
  return httpFetch<T>(v1Path(path), { method: 'GET' })
}

export async function v1Post<T>(path: string, body?: unknown): Promise<T> {
  return httpFetch<T>(v1Path(path), { method: 'POST', body })
}

/** GET racine OpenAPI (`/protected/document`, …). */
export async function rootGet<T>(path: string, skipAuth = false): Promise<T> {
  return httpFetch<T>(rootPath(path), { method: 'GET', skipAuth })
}

/** POST racine OpenAPI (`/private/document`, …). */
export async function rootPost<T>(path: string, body?: unknown, skipAuth = false): Promise<T> {
  return httpFetch<T>(rootPath(path), { method: 'POST', body, skipAuth })
}
