<script setup lang="ts">

import { computed, ref, watch, onMounted } from 'vue'

import { RouterLink, useRouter } from 'vue-router'

import { useEvaluationStore } from '@/stores/evaluations'

import { useAuthStore } from '@/stores/auth'

import { useTeacherStore } from '@/stores/teachers'

import { useCourseStore } from '@/stores/courses'

import { useClassroomStore } from '@/stores/classrooms'

import AppButton from '@/components/ui/AppButton.vue'

import AppBadge from '@/components/ui/AppBadge.vue'

import AppCard from '@/components/ui/AppCard.vue'

import AppStatCard from '@/components/ui/AppStatCard.vue'


import DashboardPage from '@/components/layout/DashboardPage.vue'
import WorkspaceQualityPrompt from '@/components/account/WorkspaceQualityPrompt.vue'
import TeacherInstitutionAlerts from '@/components/teacher/TeacherInstitutionAlerts.vue'

import DashboardSection from '@/components/layout/DashboardSection.vue'
import DashboardTile from '@/components/layout/DashboardTile.vue'

import AppAttendanceCalendar from '@/components/attendance/AppAttendanceCalendar.vue'

import PresenceSessionPanel from '@/components/teacher/PresenceSessionPanel.vue'

import { useTeacherAttendanceCalendar } from '@/composables/useTeacherAttendanceCalendar'

import { formatDate } from '@/utils/helpers'
import { isApiEnabled } from '@/config/features'
import { useServerShimmer } from '@/composables/useServerShimmer'
import AppShimmerStats from '@/components/loading/AppShimmerStats.vue'

import { getGroupShareUrl } from '@/utils/access'

import {
  ClipboardList,
  Clock,
  Users,
  Copy,
  Check,
  Radio,
  Link,
  Share2,
  ShieldAlert,
  CheckCircle,
  CalendarCheck,
  Plus,
  RefreshCw,
  ArrowRight,
} from '@lucide/vue'
import { EVALUATION_TYPE_LABELS, SESSION_STATUS_LABELS } from '@/types'
import { evaluationStatusDisplay } from '@/utils/institutionAffiliation'
import { submissionSessionId } from '@/utils/evaluationApiMapper'

const router = useRouter()
const store = useEvaluationStore()
const auth = useAuthStore()
const teacherStore = useTeacherStore()
const courseStore = useCourseStore()
const classroomStore = useClassroomStore()

const copiedClassLink = ref(false)
const copiedClassCode = ref(false)
const classError = ref('')
const classSuccess = ref('')
const generatingClass = ref(false)
const sharingClass = ref(false)
const showClassroomSection = ref(false)
const presenceCourseFilter = ref('all')
const refreshing = ref(false)

const teacherId = computed(() => auth.currentUser?.id ?? '')
const statsLoading = ref(isApiEnabled())

async function refreshTeacherData() {
  if (!isApiEnabled()) return
  refreshing.value = true
  statsLoading.value = true
  try {
    await Promise.all([
      teacherStore.loadMyProfile(),
      store.syncFromApi(),
      classroomStore.syncMine(),
    ])
  } finally {
    statsLoading.value = false
    refreshing.value = false
  }
}

onMounted(() => {
  if (isApiEnabled()) void refreshTeacherData()
})

const { showShimmer: evaluationsShimmer } = useServerShimmer(
  computed(() => statsLoading.value || store.apiLoading),
)

const teacherAttendanceRecords = computed(() =>
  teacherId.value ? courseStore.getAttendanceHistoryForTeacher(teacherId.value) : []
)

const {
  selectedDate: selectedPresenceDate,
  absenceRows,
  presenceCalendarMarks,
  absenceRowForMark,
  totalAbsences,
} = useTeacherAttendanceCalendar({
  attendanceRecords: teacherAttendanceRecords,
  courseFilter: presenceCourseFilter,
  getCourseById: (id) => courseStore.getById(id),
  getUserById: (id) => auth.getUserById(id),
})

const myClass = computed(() => {
  if (!auth.currentUser) return null
  if (isApiEnabled()) {
    const api = classroomStore.myClassrooms[0]
    const user = auth.currentUser
    return api
      ? classroomStore.getMappedCourse(api.id, {
          id: user.id,
          displayName: `${user.firstName} ${user.lastName}`.trim(),
        })
      : null
  }
  const courses = courseStore.getCoursesForTeacher(auth.currentUser.id)
  return courses[0] ?? null
})

watch(
  myClass,
  (course) => {
    if (course && course.studentUserIds.length > 0) {
      showClassroomSection.value = true
    }
  },
  { immediate: true }
)



const myEvaluations = computed(() =>
  auth.currentUser ? store.getTeacherEvaluationsSorted(auth.currentUser.id) : [],
)

const teacherSessions = computed(() =>
  auth.currentUser ? store.getSessionsForTeacher(auth.currentUser.id) : [],
)

const recentEvaluations = computed(() => myEvaluations.value.slice(0, 5))

const recentSubmissions = computed(() =>
  teacherSessions.value
    .slice()
    .sort(
      (a, b) =>
        new Date(b.submittedAt ?? b.startedAt).getTime() -
        new Date(a.submittedAt ?? a.startedAt).getTime(),
    )
    .slice(0, 5),
)

const stats = computed(() => {
  const evals = myEvaluations.value
  const sessions = teacherSessions.value
  return {
    total: evals.length,
    active: evals.filter((e) => e.status === 'active').length,
    sessions: sessions.length,
    submitted: sessions.filter(
      (s) => s.status === 'submitted' || s.apiSubmissionId != null || !!s.submittedAt,
    ).length,
    cheaters: sessions.filter((s) => s.violations.length > 0 || s.status === 'failed').length,
  }
})

function evaluationLabel(evaluationId: string) {
  return myEvaluations.value.find((e) => e.id === evaluationId || String(e.apiId) === evaluationId)
    ?.title
}

function submissionRowId(session: (typeof teacherSessions.value)[number]) {
  if (session.apiEvaluationId != null && session.apiSubmissionId != null) {
    return submissionSessionId(session.apiEvaluationId, session.apiSubmissionId)
  }
  return session.id
}



function createClassroom() {
  if (!auth.currentUser) return
  // Mode API : création locale invisible dans myClassrooms → ouvrir le formulaire salles.
  if (isApiEnabled()) {
    void router.push('/teacher/courses?create=1')
    return
  }
  courseStore.createCourse({
    teacherId: auth.currentUser.id,
    teacherName: `${auth.currentUser.firstName} ${auth.currentUser.lastName}`,
    name: 'Ma salle',
    subject: 'Général',
  })
  showClassroomSection.value = true
}



function copyClassLink() {

  if (!myClass.value) return

  navigator.clipboard.writeText(getGroupShareUrl(myClass.value.enrollmentCode))

  copiedClassLink.value = true

  setTimeout(() => (copiedClassLink.value = false), 2000)

}



function copyClassCode() {

  if (!myClass.value) return

  navigator.clipboard.writeText(myClass.value.enrollmentCode)

  copiedClassCode.value = true

  setTimeout(() => (copiedClassCode.value = false), 2000)

}



function generateClassLink() {

  if (!myClass.value) return

  classError.value = ''

  classSuccess.value = ''

  generatingClass.value = true

  const result = courseStore.generateClassEnrollment(myClass.value.id)

  generatingClass.value = false

  if (!result.ok) {

    classError.value = result.error

    return

  }

  classSuccess.value = 'Lien classe généré.'

}



function shareClassLink() {

  if (!myClass.value) return

  classError.value = ''

  classSuccess.value = ''

  sharingClass.value = true

  const result = courseStore.shareClassEnrollment(myClass.value.id)

  sharingClass.value = false

  if (!result.ok) {

    classError.value = result.error

    return

  }

  classSuccess.value = 'Partagé à votre salle.'

}

</script>



<template>

  <DashboardPage>

    <DashboardSection spacing="loose" variant="intro">

    <WorkspaceQualityPrompt
      v-if="!auth.hasStudentQuality"
      v-reveal="96"
      class="mb-4"
      target="student"
    />

    <TeacherInstitutionAlerts v-reveal="97" />

    <div v-reveal class="min-w-0">

      <p class="label-caps mb-2">Espace enseignant</p>

      <h1 class="font-display text-2xl sm:text-3xl text-brand-dark tracking-tight break-words">

        Bonjour, {{ auth.currentUser?.firstName }}

      </h1>

      <p class="mt-1 text-sm text-ink-muted">

        {{ auth.currentUser?.institution || auth.currentUser?.email }}

        <span v-if="myClass" class="text-ink-faint"> · {{ myClass.name }}</span>

      </p>

    </div>

    </DashboardSection>



    <DashboardSection spacing="loose">

    <div v-reveal="100" class="dashboard-stats">

      <AppShimmerStats v-if="evaluationsShimmer" :count="3" :columns="3" />

      <template v-else>

      <RouterLink to="/teacher/evaluations" class="block min-w-0">
        <AppStatCard :value="stats.total" label="Évaluations" :icon="ClipboardList" :delay="0" />
      </RouterLink>

      <AppStatCard :value="stats.active" label="Actives" :icon="Clock" :delay="1" />

      <RouterLink to="/teacher/submissions" class="block min-w-0">
        <AppStatCard :value="stats.submitted" label="Soumissions" :icon="Radio" :delay="2" />
      </RouterLink>

      </template>

    </div>

    <div
      v-if="store.apiError"
      class="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border border-danger/20 bg-danger-bg px-4 py-3 text-sm text-danger"
    >
      <p class="m-0">Impossible de synchroniser vos évaluations. {{ store.apiError }}</p>
      <AppButton variant="outline" size="sm" :loading="refreshing" @click="refreshTeacherData">
        <RefreshCw class="w-3.5 h-3.5" />
        Réessayer
      </AppButton>
    </div>

    </DashboardSection>

    <DashboardSection>
      <div class="grid gap-4 lg:grid-cols-2">
        <AppCard
          v-reveal="80"
          title="Évaluations récentes"
          :subtitle="`${stats.total} au total`"
          hover
        >
          <div v-if="evaluationsShimmer" class="space-y-3">
            <div v-for="i in 3" :key="i" class="h-12 bg-paper-warm/80 animate-pulse" />
          </div>
          <div v-else-if="!recentEvaluations.length" class="py-8 text-center text-sm text-ink-muted">
            Aucune évaluation pour l’instant.
            <RouterLink to="/teacher/create" class="block mt-2 text-accent font-medium">
              Publier une épreuve
            </RouterLink>
          </div>
          <ul v-else class="m-0 p-0 list-none divide-y divide-line">
            <li v-for="evaluation in recentEvaluations" :key="evaluation.id">
              <RouterLink
                :to="`/teacher/evaluation/${evaluation.id}`"
                class="flex items-start justify-between gap-3 py-3 no-underline group"
              >
                <div class="min-w-0">
                  <p class="m-0 text-sm font-semibold text-brand-dark truncate group-hover:text-brand">
                    {{ evaluation.title }}
                  </p>
                  <p class="m-0 mt-0.5 text-xs text-ink-muted">
                    {{ evaluation.typeLabel || EVALUATION_TYPE_LABELS[evaluation.type] }}
                    · {{ evaluationStatusDisplay(evaluation) }}
                  </p>
                </div>
                <ArrowRight class="w-4 h-4 shrink-0 text-ink-faint mt-0.5 group-hover:text-brand" />
              </RouterLink>
            </li>
          </ul>
          <div class="pt-3 mt-1 border-t border-line">
            <RouterLink to="/teacher/evaluations" class="text-sm font-medium text-accent no-underline">
              Voir toutes les évaluations
            </RouterLink>
          </div>
        </AppCard>

        <AppCard
          v-reveal="100"
          title="Soumissions récentes"
          :subtitle="`${stats.submitted} copie(s)`"
          hover
        >
          <div v-if="evaluationsShimmer" class="space-y-3">
            <div v-for="i in 3" :key="`s-${i}`" class="h-12 bg-paper-warm/80 animate-pulse" />
          </div>
          <div v-else-if="!recentSubmissions.length" class="py-8 text-center text-sm text-ink-muted">
            Aucune soumission pour l’instant.
          </div>
          <ul v-else class="m-0 p-0 list-none divide-y divide-line">
            <li v-for="session in recentSubmissions" :key="session.id">
              <RouterLink
                :to="`/teacher/session/${submissionRowId(session)}`"
                class="flex items-start justify-between gap-3 py-3 no-underline group"
              >
                <div class="min-w-0">
                  <p class="m-0 text-sm font-semibold text-brand-dark truncate group-hover:text-brand">
                    {{
                      [session.studentLastName, session.studentFirstName].filter(Boolean).join(' ')
                        || 'Étudiant'
                    }}
                  </p>
                  <p class="m-0 mt-0.5 text-xs text-ink-muted truncate">
                    {{ evaluationLabel(session.evaluationId) || 'Évaluation' }}
                    · {{ SESSION_STATUS_LABELS[session.status] }}
                    <span v-if="session.score != null"> · {{ session.score }}</span>
                  </p>
                </div>
                <span class="text-[11px] text-ink-faint whitespace-nowrap">
                  {{ formatDate(session.submittedAt || session.startedAt) }}
                </span>
              </RouterLink>
            </li>
          </ul>
          <div class="pt-3 mt-1 border-t border-line">
            <RouterLink to="/teacher/submissions" class="text-sm font-medium text-accent no-underline">
              Voir toutes les soumissions
            </RouterLink>
          </div>
        </AppCard>
      </div>
    </DashboardSection>

    <DashboardSection>

    <AppCard

      v-reveal="90"

      title="Suivi des étudiants"

      subtitle="Réponses, triche et absences"

      hover

    >

      <AppShimmerStats v-if="evaluationsShimmer" :count="4" :columns="4" />
      <div v-else class="dashboard-tiles dashboard-tiles--4 mb-5">
        <DashboardTile
          to="/teacher/evaluations"
          caption="Évaluations"
          :value="stats.total"
          hint="Voir la liste"
          :icon="ClipboardList"
        />
        <DashboardTile
          to="/teacher/submissions"
          caption="Soumissions"
          :value="stats.submitted"
          hint="Copies rendues"
          :icon="CheckCircle"
        />
        <DashboardTile
          to="/teacher/history?tab=cheaters"
          caption="Alertes triche"
          :value="stats.cheaters"
          hint="Violations & échecs"
          :icon="ShieldAlert"
          tone="danger"
        />
        <DashboardTile
          to="/teacher/attendance"
          caption="Absences"
          :value="absenceRows.length"
          :hint="`${totalAbsences} absence(s) · calendrier`"
          :icon="Users"
          tone="muted"
        />
      </div>

    </AppCard>

    </DashboardSection>



    <DashboardSection v-if="myClass">

    <AppCard

      v-reveal="95"

      title="Calendrier des présences"

      subtitle="Présences et absences par séance"

      hover

    >

      <div v-if="absenceRows.length === 0" class="text-center py-10 px-2 text-sm text-ink-muted">

        Ouvrez une session de présence pour commencer à enregistrer les séances.

      </div>

      <AppAttendanceCalendar

        v-else

        v-model:selected-date="selectedPresenceDate"

        :marks="presenceCalendarMarks"

      >

        <template #detail="{ marks }">

          <div class="space-y-4 mt-2">

            <article

              v-for="mark in marks"

              :key="mark.id"

              class="border border-line p-4 bg-white text-sm"

            >

              <template v-if="absenceRowForMark(mark)">

                <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-3">

                  <div>

                    <p class="font-medium text-ink">{{ mark.title }}</p>

                    <p class="text-xs text-ink-muted mt-0.5">{{ mark.subtitle }}</p>

                  </div>

                  <div class="flex flex-wrap gap-2">

                    <AppBadge variant="success">

                      {{ absenceRowForMark(mark)!.presentCount }} présent(s)

                    </AppBadge>

                    <AppBadge

                      v-if="absenceRowForMark(mark)!.absentCount > 0"

                      variant="danger"

                    >

                      {{ absenceRowForMark(mark)!.absentCount }} absent(s)

                    </AppBadge>

                  </div>

                </div>

                <div

                  v-if="absenceRowForMark(mark)!.absentStudents.length > 0"

                  class="mb-3"

                >

                  <p class="text-xs font-semibold uppercase tracking-wide text-danger mb-2">

                    Absents

                  </p>

                  <ul class="space-y-1 text-ink-muted">

                    <li

                      v-for="student in absenceRowForMark(mark)!.absentStudents"

                      :key="student.userId"

                    >

                      {{ student.name }}

                      <span class="text-ink-faint font-mono text-xs">· {{ student.studentId }}</span>

                    </li>

                  </ul>

                </div>

                <details>

                  <summary class="text-accent font-medium cursor-pointer hover:text-accent-hover">

                    Voir les présents ({{ absenceRowForMark(mark)!.presentCount }})

                  </summary>

                  <ul class="mt-3 space-y-1 text-ink-muted">

                    <li

                      v-for="record in absenceRowForMark(mark)!.presentRecords"

                      :key="record.id"

                    >

                      {{

                        (() => {

                          const u = auth.getUserById(record.studentUserId)

                          return u ? `${u.lastName} ${u.firstName}` : 'Étudiant'

                        })()

                      }}

                      <span class="text-ink-faint text-xs">· {{ formatDate(record.markedAt) }}</span>

                    </li>

                  </ul>

                </details>

              </template>

            </article>

          </div>

        </template>

      </AppAttendanceCalendar>

      <div v-if="absenceRows.length > 0" class="mt-5 pt-4 border-t border-line">

        <RouterLink to="/teacher/attendance">

          <AppButton variant="outline" size="sm">

            <CalendarCheck class="w-4 h-4" />

            Historique complet des présences

          </AppButton>

        </RouterLink>

      </div>

    </AppCard>

    </DashboardSection>



    <DashboardSection>

    <AppCard

      v-reveal="250"

      title="Salle de classe"

      subtitle="Optionnel - présence et groupe d'étudiants"

      :hover="false"

    >

      <div v-if="!myClass" class="space-y-4">

        <p class="text-sm text-ink-muted">

          Vous pouvez créer des évaluations sans salle. Créez une salle uniquement si vous souhaitez

          gérer un groupe d'étudiants ou la présence en WiFi.

        </p>

        <AppButton variant="outline" @click="createClassroom">

          <Users class="w-4 h-4" />

          Créer une salle (optionnel)

        </AppButton>

      </div>



      <div v-else class="space-y-6">

        <div class="flex flex-wrap items-center justify-between gap-3">

          <p class="text-sm text-ink-muted">

            {{ myClass.name }} · {{ myClass.studentUserIds.length }} étudiant(s)

          </p>

          <div class="flex flex-wrap gap-2">
            <AppButton variant="outline" size="sm" to="/teacher/courses?create=1">
              <Plus class="w-4 h-4" />
              Créer une salle
            </AppButton>
            <AppButton variant="outline" size="sm" :to="`/teacher/courses/${myClass.id}`">
              Gérer la salle
            </AppButton>
          </div>

        </div>



        <details class="group" :open="showClassroomSection">

          <summary class="text-sm font-medium text-accent cursor-pointer hover:text-accent-hover">

            Présence et lien classe

          </summary>

          <div class="mt-6 space-y-8 pt-6 border-t border-line">

            <div>

              <p class="text-sm font-medium text-ink mb-4">Présence en salle</p>

              <PresenceSessionPanel :course-id="myClass.id" :member-count="myClass.studentUserIds.length" />

            </div>



            <div class="space-y-3">
              <p class="text-sm font-medium text-ink">Lien classe</p>

              <div v-if="!myClass.enrollmentPublishedAt">
                <AppButton :disabled="generatingClass" variant="outline" size="sm" @click="generateClassLink">
                  <Link class="w-4 h-4" />
                  {{ generatingClass ? 'Génération…' : 'Générer le code' }}
                </AppButton>
              </div>

              <template v-else>
                <div class="flex flex-wrap items-center gap-2">
                  <span
                    class="inline-flex items-center px-2.5 py-1.5 bg-accent-light border border-accent/20 font-mono text-sm font-semibold text-accent tracking-wider"
                  >
                    {{ myClass.enrollmentCode }}
                  </span>
                  <AppButton variant="outline" size="sm" class="!min-h-9 h-9" @click="copyClassCode">
                    <Check v-if="copiedClassCode" class="w-4 h-4 text-accent" />
                    <Copy v-else class="w-4 h-4" />
                    Copier
                  </AppButton>
                  <AppButton variant="outline" size="sm" class="!min-h-9 h-9" @click="copyClassLink">
                    <Check v-if="copiedClassLink" class="w-4 h-4 text-accent" />
                    <Copy v-else class="w-4 h-4" />
                    Lien
                  </AppButton>
                  <AppButton
                    size="sm"
                    class="!min-h-9 h-9"
                    :disabled="sharingClass || !!myClass.enrollmentSharedAt"
                    @click="shareClassLink"
                  >
                    <Share2 class="w-4 h-4" />
                    {{ myClass.enrollmentSharedAt ? 'Partagé' : sharingClass ? '…' : 'Partager' }}
                  </AppButton>
                </div>
              </template>

              <p v-if="classError" class="text-sm text-danger">{{ classError }}</p>

              <p v-if="classSuccess" class="text-sm text-accent">{{ classSuccess }}</p>

            </div>

          </div>

        </details>

      </div>

    </AppCard>

    </DashboardSection>

  </DashboardPage>

</template>

