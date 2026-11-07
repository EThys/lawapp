import { computed, ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import {
  canValidateStudentsAtInstitution,
  canValidateTeachersAtInstitution,
  getPrimaryInstitutionMembership,
} from '@/utils/platformAccess'
import {
  listAffiliationRequestsGrouped,
  rejectStudentPath,
  rejectTeacherAffiliation,
  verifyStudentPath,
  verifyTeacherAffiliation,
  type AffiliationQueueItem,
} from '@/api/institutionAdmin'
import { isApiEnabled } from '@/config/features'
import { extractApiError } from '@/api/client'
import { appToast } from '@/utils/toast'

export function useInstitutionQueue() {
  const auth = useAuthStore()
  const membership = computed(() => getPrimaryInstitutionMembership(auth.currentUser))
  const etabId = computed(() => membership.value?.etablissementId ?? 0)
  const etabLabel = computed(() => membership.value?.etablissementLabel ?? 'Établissement')
  const canTeachers = computed(() => canValidateTeachersAtInstitution(auth.currentUser, etabId.value))
  const canStudents = computed(() => canValidateStudentsAtInstitution(auth.currentUser, etabId.value))

  const loading = ref(false)
  const queueError = ref('')
  const queue = ref<AffiliationQueueItem[]>([])
  const actingId = ref<number | null>(null)

  function itemKind(item: AffiliationQueueItem): 'teacher' | 'student' | 'evaluation' | 'unknown' {
    const t = String(item.type ?? '').toLowerCase()
    if (t.includes('teacher') || item.teacherId != null) return 'teacher'
    if (t.includes('student') || item.studentPathId != null) return 'student'
    if (t.includes('eval') || item.evaluationId != null) return 'evaluation'
    return 'unknown'
  }

  function itemLabel(item: AffiliationQueueItem): string {
    if (typeof item.label === 'string' && item.label.trim()) return item.label.trim()
    const first = typeof item.firstName === 'string' ? item.firstName : ''
    const last = typeof item.lastName === 'string' ? item.lastName : ''
    const full = `${first} ${last}`.trim()
    if (full) return full
    const email = typeof item.email === 'string' ? item.email : ''
    if (email) return email
    const kind = itemKind(item)
    if (kind === 'teacher') return `Enseignant #${item.teacherId ?? item.id}`
    if (kind === 'student') return `Parcours #${item.studentPathId ?? item.id}`
    if (kind === 'evaluation') return `Évaluation #${item.evaluationId ?? item.id}`
    return `Demande #${item.id}`
  }

  const pendingItems = computed(() =>
    queue.value.filter((q) => String(q.status ?? 'pending').toLowerCase().includes('pending')),
  )
  const pendingTeachers = computed(() => pendingItems.value.filter((q) => itemKind(q) === 'teacher'))
  const pendingStudents = computed(() => pendingItems.value.filter((q) => itemKind(q) === 'student'))
  const pendingEvaluations = computed(() =>
    pendingItems.value.filter((q) => itemKind(q) === 'evaluation'),
  )

  async function loadQueue() {
    queueError.value = ''
    if (!isApiEnabled() || etabId.value <= 0) return
    loading.value = true
    try {
      queue.value = await listAffiliationRequestsGrouped(etabId.value, { status: 'pending' })
    } catch (e) {
      queueError.value = extractApiError(e)
      queue.value = []
    } finally {
      loading.value = false
    }
  }

  async function approveItem(item: AffiliationQueueItem) {
    if (etabId.value <= 0) return
    actingId.value = item.id
    try {
      const kind = itemKind(item)
      if (kind === 'teacher') {
        await verifyTeacherAffiliation(etabId.value, item.id)
        appToast.success('Enseignant validé.')
      } else if (kind === 'student') {
        await verifyStudentPath(etabId.value, item.id)
        appToast.success('Parcours étudiant validé.')
      } else {
        appToast.warning('Action non disponible pour ce type.')
        return
      }
      await loadQueue()
    } catch (e) {
      appToast.error(extractApiError(e))
    } finally {
      actingId.value = null
    }
  }

  async function rejectItem(item: AffiliationQueueItem) {
    if (etabId.value <= 0) return
    if (!window.confirm(`Refuser « ${itemLabel(item)} » ?`)) return
    actingId.value = item.id
    try {
      const kind = itemKind(item)
      if (kind === 'teacher') {
        await rejectTeacherAffiliation(etabId.value, item.id, {
          reason: 'Refusé par l’établissement',
        })
        appToast.success('Demande refusée.')
      } else if (kind === 'student') {
        await rejectStudentPath(etabId.value, item.id, { reason: 'Refusé par l’établissement' })
        appToast.success('Parcours refusé.')
      } else {
        appToast.warning('Refus non disponible.')
        return
      }
      await loadQueue()
    } catch (e) {
      appToast.error(extractApiError(e))
    } finally {
      actingId.value = null
    }
  }

  return {
    membership,
    etabId,
    etabLabel,
    canTeachers,
    canStudents,
    loading,
    queueError,
    queue,
    actingId,
    pendingItems,
    pendingTeachers,
    pendingStudents,
    pendingEvaluations,
    itemKind,
    itemLabel,
    loadQueue,
    approveItem,
    rejectItem,
  }
}
