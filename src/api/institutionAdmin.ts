import { apiGet, apiPut } from '@/api/http'
import type { AffiliationRejectRequest, ApiMessageResponse } from '@/api/types'
import { unwrapList, unwrapObject } from '@/utils/apiHelpers'

export type AffiliationRequestKind = 'teacher' | 'student' | 'evaluation'

export type AffiliationQueueItem = {
  id: number
  type?: AffiliationRequestKind | string
  status?: string
  label?: string
  userId?: number
  teacherId?: number
  studentPathId?: number
  evaluationId?: number
  requestedAt?: string
  [key: string]: unknown
}

/** GET /api/v1/private/etablissements/{etabId}/affiliation-requests */
export async function listAffiliationRequests(
  etabId: number,
  filters?: { status?: string; type?: AffiliationRequestKind },
): Promise<AffiliationQueueItem[]> {
  const params = new URLSearchParams()
  if (filters?.status) params.set('status', filters.status)
  if (filters?.type) params.set('type', filters.type)
  const qs = params.toString()
  const path = qs
    ? `private/etablissements/${etabId}/affiliation-requests?${qs}`
    : `private/etablissements/${etabId}/affiliation-requests`
  const data = await apiGet<unknown>(path)
  return unwrapList<AffiliationQueueItem>(data).filter((item) => item && typeof item.id === 'number')
}

function asQueueItems(raw: unknown, forcedType?: AffiliationRequestKind): AffiliationQueueItem[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((item) => {
      if (!item || typeof item !== 'object') return null
      const row = item as AffiliationQueueItem
      if (typeof row.id !== 'number') return null
      return {
        ...row,
        type: row.type ?? forcedType,
      }
    })
    .filter((x): x is AffiliationQueueItem => x != null)
}

function parseQueuePayload(data: unknown): AffiliationQueueItem[] {
  if (Array.isArray(data)) return asQueueItems(data)
  const obj = unwrapObject<Record<string, unknown>>(data)
  if (!obj) return []

  const merged: AffiliationQueueItem[] = []
  merged.push(...asQueueItems(obj.teachers, 'teacher'))
  merged.push(...asQueueItems(obj.students, 'student'))
  merged.push(...asQueueItems(obj.evaluations, 'evaluation'))
  merged.push(...asQueueItems(obj.items))
  merged.push(...asQueueItems(obj.requests))
  if (merged.length) return merged

  for (const key of ['session', 'data', 'content']) {
    const nested = obj[key]
    if (Array.isArray(nested)) return asQueueItems(nested)
    if (nested && typeof nested === 'object') {
      const deep = parseQueuePayload(nested)
      if (deep.length) return deep
    }
  }
  return unwrapList<AffiliationQueueItem>(data).filter((item) => item && typeof item.id === 'number')
}

/** Variante tolérante si le backend renvoie des tableaux groupés. */
export async function listAffiliationRequestsGrouped(
  etabId: number,
  filters?: { status?: string },
): Promise<AffiliationQueueItem[]> {
  const params = new URLSearchParams()
  if (filters?.status) params.set('status', filters.status)
  const qs = params.toString()
  const path = qs
    ? `private/etablissements/${etabId}/affiliation-requests?${qs}`
    : `private/etablissements/${etabId}/affiliation-requests`
  const data = await apiGet<unknown>(path)
  return parseQueuePayload(data)
}

export async function verifyTeacherAffiliation(
  etabId: number,
  affiliationId: number,
): Promise<ApiMessageResponse> {
  return apiPut<ApiMessageResponse>(
    `private/etablissements/${etabId}/teacher-affiliations/${affiliationId}/verify`,
  )
}

export async function rejectTeacherAffiliation(
  etabId: number,
  affiliationId: number,
  body?: AffiliationRejectRequest,
): Promise<ApiMessageResponse> {
  return apiPut<ApiMessageResponse>(
    `private/etablissements/${etabId}/teacher-affiliations/${affiliationId}/reject`,
    body ?? {},
  )
}

export async function verifyStudentPath(
  etabId: number,
  pathId: number,
): Promise<ApiMessageResponse> {
  return apiPut<ApiMessageResponse>(
    `private/etablissements/${etabId}/student-paths/${pathId}/verify`,
  )
}

export async function rejectStudentPath(
  etabId: number,
  pathId: number,
  body?: AffiliationRejectRequest,
): Promise<ApiMessageResponse> {
  return apiPut<ApiMessageResponse>(
    `private/etablissements/${etabId}/student-paths/${pathId}/reject`,
    body ?? {},
  )
}
