import { getGoogleAuthRedirectUrl } from '@/api/auth'

const OAUTH_RETURN_KEY = 'lawapp_oauth_return'
const OAUTH_PENDING_KEY = 'lawapp_oauth_pending'
/** JWT capturés depuis l’URL (puis retirés) avant le montage Vue Router. */
const OAUTH_STASHED_TOKENS_KEY = 'lawapp_oauth_stashed_tokens'
const OAUTH_STASHED_ERROR_KEY = 'lawapp_oauth_stashed_error'

const OAUTH_QUERY_KEYS = [
  'token',
  'accessToken',
  'access_token',
  'refresh_token',
  'refreshToken',
  'error',
  'error_description',
  'oauth',
  'oauth_error',
  'message',
] as const

export interface GoogleOAuthReturn {
  redirect?: string | null
  role?: string | null
}

export interface GoogleOAuthTokens {
  accessToken: string
  refreshToken?: string
}

/** Mémorise la destination après retour Google (avant redirection backend). */
export function stashGoogleOAuthReturn(payload: GoogleOAuthReturn) {
  try {
    sessionStorage.setItem(OAUTH_RETURN_KEY, JSON.stringify(payload))
  } catch {
    /* private mode */
  }
}

export function consumeGoogleOAuthReturn(): GoogleOAuthReturn {
  try {
    const raw = sessionStorage.getItem(OAUTH_RETURN_KEY)
    sessionStorage.removeItem(OAUTH_RETURN_KEY)
    if (!raw) return {}
    return JSON.parse(raw) as GoogleOAuthReturn
  } catch {
    return {}
  }
}

export function markGoogleOAuthPending() {
  try {
    sessionStorage.setItem(OAUTH_PENDING_KEY, '1')
  } catch {
    /* private mode */
  }
}

export function isGoogleOAuthPending(): boolean {
  try {
    return sessionStorage.getItem(OAUTH_PENDING_KEY) === '1'
  } catch {
    return false
  }
}

export function clearGoogleOAuthPending() {
  try {
    sessionStorage.removeItem(OAUTH_PENDING_KEY)
  } catch {
    /* private mode */
  }
}

function stashRecoveredTokens(tokens: GoogleOAuthTokens) {
  try {
    sessionStorage.setItem(OAUTH_STASHED_TOKENS_KEY, JSON.stringify(tokens))
    sessionStorage.setItem(OAUTH_PENDING_KEY, '1')
  } catch {
    /* private mode */
  }
}

function consumeStashedTokens(): GoogleOAuthTokens | null {
  try {
    const raw = sessionStorage.getItem(OAUTH_STASHED_TOKENS_KEY)
    sessionStorage.removeItem(OAUTH_STASHED_TOKENS_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as GoogleOAuthTokens
    if (!parsed?.accessToken?.trim()) return null
    return {
      accessToken: parsed.accessToken.trim(),
      refreshToken: parsed.refreshToken?.trim() || undefined,
    }
  } catch {
    return null
  }
}

/**
 * À appeler au boot (avant Vue Router) : lit `?token=` / `refresh_token`,
 * les met de côté, et nettoie l’URL pour ne pas laisser les JWT visibles.
 */
export function captureAndStripOAuthParamsFromUrl(): GoogleOAuthTokens | null {
  if (typeof window === 'undefined') return null

  const oauthError = parseGoogleOAuthError(window.location.search)
  if (oauthError) {
    try {
      sessionStorage.setItem(OAUTH_STASHED_ERROR_KEY, oauthError)
      sessionStorage.setItem(OAUTH_PENDING_KEY, '1')
    } catch {
      /* private mode */
    }
  }

  const tokens = parseGoogleOAuthTokens(window.location.search, window.location.hash)
  const url = new URL(window.location.href)
  let stripped = false
  for (const key of OAUTH_QUERY_KEYS) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key)
      stripped = true
    }
  }
  // Hash de type #token=… / #access_token=…
  if (url.hash && /(?:token|accessToken|access_token|refresh_token)=/i.test(url.hash)) {
    url.hash = ''
    stripped = true
  }
  if (stripped) {
    const clean = `${url.pathname}${url.search}${url.hash}`
    window.history.replaceState(window.history.state, '', clean || '/')
  }

  if (tokens) {
    stashRecoveredTokens(tokens)
    return tokens
  }
  return null
}

/** Erreur OAuth éventuellement capturée au boot (avant nettoyage d’URL). */
export function consumeStashedOAuthError(): string | null {
  try {
    const raw = sessionStorage.getItem(OAUTH_STASHED_ERROR_KEY)
    sessionStorage.removeItem(OAUTH_STASHED_ERROR_KEY)
    return raw?.trim() || null
  } catch {
    return null
  }
}

/** Indique qu’il reste des JWT OAuth à finaliser (stash ou pending). */
export function hasPendingGoogleOAuthTokens(): boolean {
  if (isGoogleOAuthPending()) return true
  try {
    return !!sessionStorage.getItem(OAUTH_STASHED_TOKENS_KEY)
  } catch {
    return false
  }
}

function firstString(source: URLSearchParams, keys: string[]): string | null {
  for (const key of keys) {
    const v = source.get(key)
    if (v?.trim()) return v.trim()
  }
  return null
}

function pickHeader(headers: Headers, names: string[]): string | null {
  for (const name of names) {
    const v = headers.get(name)
    if (v?.trim()) return v.trim()
  }
  return null
}

/** JWT renvoyés dans les en-têtes de la réponse OAuth réussie. */
export function tokensFromResponseHeaders(headers: Headers): GoogleOAuthTokens | null {
  const auth = pickHeader(headers, ['Authorization', 'authorization'])
  let accessToken = pickHeader(headers, [
    'token',
    'Token',
    'access-token',
    'access_token',
    'accessToken',
    'x-auth-token',
    'x-access-token',
  ])
  if (!accessToken && auth) {
    accessToken = auth.replace(/^Bearer\s+/i, '').trim()
  }
  if (!accessToken) return null

  const refreshToken =
    pickHeader(headers, [
      'refresh-token',
      'refresh_token',
      'refreshToken',
      'x-refresh-token',
    ]) || undefined

  return { accessToken, refreshToken }
}

/** Cookies non HttpOnly éventuellement posés par le backend (Set-Cookie). */
export function tokensFromCookies(): GoogleOAuthTokens | null {
  if (typeof document === 'undefined') return null
  const map: Record<string, string> = {}
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const eq = trimmed.indexOf('=')
    if (eq < 0) continue
    const key = trimmed.slice(0, eq).trim()
    const value = decodeURIComponent(trimmed.slice(eq + 1).trim())
    map[key] = value
  }
  const accessToken =
    map.token ||
    map.accessToken ||
    map.access_token ||
    map.jwt ||
    map.lawapp_token ||
    map.Authorization?.replace(/^Bearer\s+/i, '')
  if (!accessToken?.trim()) return null
  const refreshToken =
    map.refresh_token || map.refreshToken || map.lawapp_refresh_token || undefined
  return { accessToken: accessToken.trim(), refreshToken }
}

/**
 * Extrait JWT éventuels dans l’URL (query / hash) -
 * utile si le Location de redirection vers l’accueil les embarque.
 */
export function parseGoogleOAuthTokens(
  search: string = typeof window !== 'undefined' ? window.location.search : '',
  hash: string = typeof window !== 'undefined' ? window.location.hash : '',
): GoogleOAuthTokens | null {
  const query = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  const hashQuery = new URLSearchParams(
    hash.startsWith('#') ? hash.slice(1).replace(/^\?/, '') : hash,
  )

  const accessToken =
    firstString(query, ['token', 'accessToken', 'access_token']) ??
    firstString(hashQuery, ['token', 'accessToken', 'access_token'])
  if (!accessToken) return null

  const refreshToken =
    firstString(query, ['refresh_token', 'refreshToken']) ??
    firstString(hashQuery, ['refresh_token', 'refreshToken']) ??
    undefined

  return { accessToken, refreshToken }
}

export function parseGoogleOAuthError(
  search: string = typeof window !== 'undefined' ? window.location.search : '',
): string | null {
  const query = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  if (query.has('error') || query.get('oauth') === 'error' || query.get('oauth_error')) {
    const detail =
      query.get('error_description') ||
      query.get('message') ||
      query.get('oauth_error') ||
      query.get('error')
    if (detail && detail !== 'error' && detail !== 'true') {
      return `Connexion Google impossible : ${detail}`
    }
    return 'Connexion Google annulée ou refusée.'
  }
  return null
}

function tokensFromLocationHeader(location: string | null): GoogleOAuthTokens | null {
  if (!location) return null
  try {
    const url = new URL(location, typeof window !== 'undefined' ? window.location.origin : undefined)
    return parseGoogleOAuthTokens(url.search, url.hash)
  } catch {
    return null
  }
}

/**
 * Spring derrière Cloudflare renvoie parfois Location en http:// -
 * on force https pour l’hôte backend (évite cookies / OAuth cassés).
 */
export function preferHttpsBackendUrl(raw: string): string {
  try {
    const url = new URL(raw, typeof window !== 'undefined' ? window.location.origin : undefined)
    if (
      url.protocol === 'http:' &&
      /(?:^|\.)lawapp50\.com$/i.test(url.hostname)
    ) {
      url.protocol = 'https:'
    }
    return url.toString()
  } catch {
    return raw
  }
}

/** Ajoute l’e-mail saisi pour que Google propose ce compte, quand l’URL est déjà celle de Google. */
export function withGoogleLoginHint(rawUrl: string, email?: string | null): string {
  const hint = email?.trim()
  if (!hint) return rawUrl
  try {
    const url = new URL(rawUrl, typeof window !== 'undefined' ? window.location.origin : undefined)
    if (!/(^|\.)google\.com$/i.test(url.hostname)) return rawUrl
    if (!url.searchParams.has('login_hint')) url.searchParams.set('login_hint', hint)
    return url.toString()
  } catch {
    return rawUrl
  }
}

export type GoogleAuthStart =
  | { status: 'redirect' }
  | { status: 'tokens'; tokens: GoogleOAuthTokens }
  | { status: 'failed'; error: string }

/**
 * Démarre la connexion Google par une navigation du navigateur.
 * Un `fetch` échoue : la réponse est une redirection vers Google, que CORS
 * et Safari (`redirect: manual`) refusent de lire. Le clic n’aboutit alors
 * qu’au message « Impossible de démarrer la connexion Google ».
 */
export async function beginGoogleAuth(options?: {
  redirect?: string | null
  role?: string | null
  email?: string | null
}): Promise<GoogleAuthStart> {
  stashGoogleOAuthReturn({
    redirect: options?.redirect ?? null,
    role: options?.role ?? null,
  })
  markGoogleOAuthPending()
  const url = withGoogleLoginHint(getGoogleAuthRedirectUrl(), options?.email)
  if (!url) {
    clearGoogleOAuthPending()
    return { status: 'failed', error: 'Lien Google indisponible. Réessayez.' }
  }
  try {
    window.location.assign(url)
    return { status: 'redirect' }
  } catch {
    clearGoogleOAuthPending()
    return { status: 'failed', error: 'Impossible de démarrer la connexion Google.' }
  }
}

/**
 * Demande le lien OAuth au backend (Location / en-têtes).
 * Si la réponse contient déjà un token (session déjà OK), le renvoie.
 */
export async function requestGoogleAuthLink(): Promise<{
  googleUrl?: string
  tokens?: GoogleOAuthTokens
}> {
  const url = getGoogleAuthRedirectUrl()
  const res = await fetch(url, {
    method: 'GET',
    redirect: 'manual',
    credentials: 'include',
    headers: { Accept: 'application/json, text/plain, */*' },
  })

  const tokens =
    tokensFromResponseHeaders(res.headers) ??
    tokensFromLocationHeader(res.headers.get('Location') || res.headers.get('location'))
  if (tokens) return { tokens }

  const location = res.headers.get('Location') || res.headers.get('location')
  if (location) return { googleUrl: preferHttpsBackendUrl(location) }

  // Fallback : suivre le flux classique si pas de Location lisible (opaque / CORS)
  return { googleUrl: preferHttpsBackendUrl(url) }
}

/**
 * Après redirection backend → accueil : récupère le token
 * (stash sessionStorage, URL, cookies, ou en-têtes /api/auth/google).
 */
export async function recoverGoogleOAuthTokens(): Promise<GoogleOAuthTokens | null> {
  // 1) Capturés au boot puis retirés de l’URL
  const fromStash = consumeStashedTokens()
  if (fromStash) return fromStash

  // 2) Encore présents dans l’URL (fallback si le boot n’a pas tourné)
  const fromUrl = captureAndStripOAuthParamsFromUrl()
  if (fromUrl) {
    // captureAndStrip vient de re-stasher : on consomme immédiatement
    return consumeStashedTokens() ?? fromUrl
  }

  const fromCookies = tokensFromCookies()
  if (fromCookies) return fromCookies

  try {
    const url = getGoogleAuthRedirectUrl()
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'manual',
      credentials: 'include',
      headers: { Accept: 'application/json, text/plain, */*' },
    })
    const fromHeaders = tokensFromResponseHeaders(res.headers)
    if (fromHeaders) return fromHeaders

    const location = res.headers.get('Location') || res.headers.get('location')
    const fromLoc = tokensFromLocationHeader(location)
    if (fromLoc) return fromLoc
  } catch {
    /* réseau / CORS */
  }

  return null
}
