import { apiGet, apiPost, apiPut } from '@/api/http'
import { unwrapList, unwrapObject } from '@/utils/apiHelpers'
import type { ApiMessageResponse } from '@/api/types'

export interface AssignInstitutionManagerRequest {
  userId: number
  etablissementId: number
}

export interface UpdateInstitutionRequest {
  name?: string
  partner?: boolean
}

export interface ManagedInstitution {
  id: number
  name?: string
  partner?: boolean
  [key: string]: unknown
}

/** POST /api/v1/private/institutions/managers - super admin. */
export async function assignInstitutionManager(
  payload: AssignInstitutionManagerRequest,
): Promise<ApiMessageResponse> {
  return apiPost<ApiMessageResponse>('private/institutions/managers', payload)
}

/** GET /api/v1/private/institutions/me */
export async function listMyManagedInstitutions(): Promise<ManagedInstitution[]> {
  const data = await apiGet<unknown>('private/institutions/me')
  return unwrapList<ManagedInstitution>(data)
    .map((row) => {
      const id = typeof row.id === 'number' ? row.id : Number((row as { etablissementId?: number }).etablissementId)
      if (!Number.isFinite(id)) return null
      return { ...row, id }
    })
    .filter((x): x is ManagedInstitution => x != null)
}

/** PUT /api/v1/private/institutions/{etabId} */
export async function updateManagedInstitution(
  etabId: number,
  payload: UpdateInstitutionRequest,
): Promise<ApiMessageResponse> {
  return apiPut<ApiMessageResponse>(`private/institutions/${etabId}`, payload)
}

/** GET pending teachers for managed institution (alternate path). */
export async function listManagedTeacherAffiliations(etabId: number): Promise<unknown[]> {
  const data = await apiGet<unknown>(`private/institutions/${etabId}/teacher-affiliations`)
  return unwrapList(data)
}

export async function verifyManagedTeacherAffiliation(
  etabId: number,
  affiliationId: number,
): Promise<ApiMessageResponse> {
  return apiPut<ApiMessageResponse>(
    `private/institutions/${etabId}/teacher-affiliations/${affiliationId}/verify`,
  )
}

export async function rejectManagedTeacherAffiliation(
  etabId: number,
  affiliationId: number,
  body?: { reason?: string },
): Promise<ApiMessageResponse> {
  return apiPut<ApiMessageResponse>(
    `private/institutions/${etabId}/teacher-affiliations/${affiliationId}/reject`,
    body ?? {},
  )
}

export function unwrapInstitutionMessage(data: unknown): string {
  const obj = unwrapObject<Record<string, unknown>>(data)
  if (obj && typeof obj.message === 'string') return obj.message
  return 'Opération effectuée.'
}
