import { apiGet, apiPut, httpFetch } from '@/api/http'
import type { HttpError } from '@/api/http'
import { apiPath } from '@/config/api'

export type SessionWorkspaceRole = 'teacher' | 'student'

/** GET /api/v1/protected/me - profil session (user, teacher, student, affiliations). */
export async function fetchSessionMe(): Promise<unknown> {
  return apiGet<unknown>('protected/me')
}

/**
 * PUT/POST /api/v1/protected/me/image
 * multipart : champ `image` ou `file` ; JSON : `{ image }` / `{ images }` / `{ avatar }` / `{ url }`.
 */
export async function uploadMyImage(file: File): Promise<unknown> {
  const form = new FormData()
  form.append('image', file)
  form.append('file', file)
  try {
    return await httpFetch<unknown>(apiPath('protected/me/image'), {
      method: 'PUT',
      body: form,
    })
  } catch (e) {
    const status = (e as HttpError)?.status
    if (status === 405 || status === 404) {
      return httpFetch<unknown>(apiPath('protected/me/image'), {
        method: 'POST',
        body: form,
      })
    }
    throw e
  }
}

export async function updateMyImageUrl(imageUrl: string): Promise<unknown> {
  return apiPut<unknown>('protected/me/image', { image: imageUrl })
}

function isMissingEndpoint(err: unknown): boolean {
  const status = (err as HttpError)?.status
  return status === 404 || status === 405 || status === 501
}

/**
 * Persiste l’espace actif (enseignant / étudiant) côté serveur.
 * Essaie plusieurs chemins jusqu’à compatibilité backend ; sinon le front garde le localStorage.
 */
export async function updateActiveWorkspace(
  role: SessionWorkspaceRole,
): Promise<'synced' | 'local_only'> {
  const attempts: { path: string; body: Record<string, string> }[] = [
    { path: 'protected/me/active-workspace', body: { role } },
    { path: 'protected/me/workspace', body: { activeRole: role } },
    { path: 'protected/me', body: { activeRole: role } },
  ]
  for (const { path, body } of attempts) {
    try {
      await apiPut<unknown>(path, body)
      return 'synced'
    } catch (err) {
      if (isMissingEndpoint(err)) continue
      throw err
    }
  }
  return 'local_only'
}
