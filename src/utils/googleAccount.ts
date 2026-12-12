/** Valeur de la colonne `from_service` pour un compte créé avec Google. */
export const GOOGLE_ACCOUNT_SERVICE = 'GOOGLE_ACCOUNT'

export const GOOGLE_ACCOUNT_LOGIN_MESSAGE =
  'Ce compte a été créé avec Google. Utilisez « Continuer avec Google ».'

function serviceField(source: unknown): unknown {
  if (!source || typeof source !== 'object') return undefined
  const rec = source as Record<string, unknown>
  if ('from_service' in rec) return rec.from_service
  if ('fromService' in rec) return rec.fromService
  return undefined
}

/**
 * Lit `from_service` sur la réponse de connexion ou le corps d'erreur.
 * `null` si la colonne est vide. `undefined` si elle est absente.
 */
function userOf(source: unknown): unknown {
  if (!source || typeof source !== 'object') return undefined
  const member = (source as Record<string, unknown>).member
  if (!member || typeof member !== 'object') return undefined
  return (member as Record<string, unknown>).user
}

export function readFromService(payload: unknown): string | null | undefined {
  if (!payload || typeof payload !== 'object') return undefined
  const root = payload as Record<string, unknown>
  const data = root.data
  const candidates = [userOf(root), root.user, userOf(data), root, data]
  for (const candidate of candidates) {
    const raw = serviceField(candidate)
    if (raw === undefined) continue
    if (raw == null) return null
    const text = String(raw).trim()
    return text ? text : null
  }
  return undefined
}

/** Compte Google : colonne présente, non nulle, et égale à GOOGLE_ACCOUNT. */
export function isGoogleAccountService(payload: unknown): boolean {
  const value = readFromService(payload)
  return value != null && value.toUpperCase() === GOOGLE_ACCOUNT_SERVICE
}
