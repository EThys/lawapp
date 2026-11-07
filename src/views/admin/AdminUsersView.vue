<script setup lang="ts">
import { onMounted, ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useTeacherStore } from '@/stores/teachers'
import { isApiEnabled } from '@/config/features'
import { assignInstitutionManager } from '@/api/institutions'
import { extractApiError } from '@/api/client'
import DashboardPage from '@/components/layout/DashboardPage.vue'
import DashboardSection from '@/components/layout/DashboardSection.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppShimmerList from '@/components/loading/AppShimmerList.vue'
import { useServerShimmer } from '@/composables/useServerShimmer'
import { AlertCircle, GraduationCap, Shield, UserCheck, UserCog, Building2 } from '@lucide/vue'
import { appToast } from '@/utils/toast'

const router = useRouter()
const auth = useAuthStore()
const teacherStore = useTeacherStore()
const apiMode = computed(() => isApiEnabled())
const { showShimmer: teachersShimmer } = useServerShimmer(computed(() => teacherStore.loading))

const recoverUserId = ref('')
const recoverMessage = ref('')
const recoverError = ref('')
const recoverLoading = ref(false)

const certifyUserId = ref('')
const certifyState = ref(true)
const certifyMessage = ref('')
const certifyError = ref('')
const certifyLoading = ref(false)

const teacherValidateId = ref('')
const teacherValidateState = ref(true)
const teacherValidateMessage = ref('')
const teacherValidateError = ref('')

const managerUserId = ref('')
const managerEtabId = ref('')
const managerMessage = ref('')
const managerError = ref('')
const managerLoading = ref(false)

onMounted(async () => {
  if (!auth.isCertified) {
    await router.replace('/account')
    return
  }
  if (apiMode.value) await teacherStore.loadAllTeachers()
})

async function handleRecoverUser() {
  recoverError.value = ''
  recoverMessage.value = ''
  const id = Number(recoverUserId.value)
  if (!Number.isFinite(id) || id <= 0) {
    recoverError.value = 'ID utilisateur invalide.'
    return
  }
  recoverLoading.value = true
  try {
    const result = await auth.recoverUser(id)
    if (!result.ok) {
      recoverError.value = result.error
      return
    }
    recoverMessage.value = result.message ?? 'Compte récupéré.'
    recoverUserId.value = ''
  } finally {
    recoverLoading.value = false
  }
}

async function handleCertifyUser() {
  certifyError.value = ''
  certifyMessage.value = ''
  const id = Number(certifyUserId.value)
  if (!Number.isFinite(id) || id <= 0) {
    certifyError.value = 'ID utilisateur invalide.'
    return
  }
  certifyLoading.value = true
  try {
    const result = await auth.certifyUser(id, certifyState.value)
    if (!result.ok) {
      certifyError.value = result.error
      return
    }
    certifyMessage.value = result.message ?? 'Certification mise à jour.'
    certifyUserId.value = ''
  } finally {
    certifyLoading.value = false
  }
}

async function handleValidateTeacher() {
  teacherValidateError.value = ''
  teacherValidateMessage.value = ''
  const id = Number(teacherValidateId.value)
  if (!Number.isFinite(id) || id <= 0) {
    teacherValidateError.value = 'ID enseignant invalide.'
    return
  }
  const result = await teacherStore.validateTeacher(id, teacherValidateState.value)
  if (!result.ok) {
    teacherValidateError.value = result.error
    return
  }
  teacherValidateMessage.value = result.message ?? 'Validation appliquée.'
}

async function handleAssignManager() {
  managerError.value = ''
  managerMessage.value = ''
  const userId = Number(managerUserId.value)
  const etablissementId = Number(managerEtabId.value)
  if (!Number.isFinite(userId) || userId <= 0 || !Number.isFinite(etablissementId) || etablissementId <= 0) {
    managerError.value = 'Indiquez un userId et un etablissementId valides.'
    return
  }
  managerLoading.value = true
  try {
    await assignInstitutionManager({ userId, etablissementId })
    managerMessage.value = 'Gestionnaire rattaché à l’établissement.'
    appToast.success(managerMessage.value)
    managerUserId.value = ''
    managerEtabId.value = ''
  } catch (e) {
    managerError.value = extractApiError(e)
  } finally {
    managerLoading.value = false
  }
}
</script>

<template>
  <DashboardPage>
    <div class="dashboard-stack">
      <DashboardSection spacing="loose" variant="intro">
        <p class="label-caps mb-2">Super admin</p>
        <h1 class="font-display text-3xl text-brand-dark tracking-tight flex items-center gap-2">
          <UserCog class="w-8 h-8 text-accent" />
          Utilisateurs &amp; rôles
        </h1>
        <p class="mt-2 text-sm text-ink-muted max-w-2xl">
          Certifier un super admin, récupérer un compte, valider un enseignant, ou nommer un manager d’établissement.
        </p>
      </DashboardSection>

      <p v-if="!apiMode" class="text-sm text-ink-muted">Mode API requis.</p>

      <template v-else>
        <DashboardSection>
          <AppCard class="p-6 space-y-5">
            <div class="flex items-center gap-2">
              <Shield class="w-5 h-5 text-accent" />
              <h2 class="font-semibold text-ink">Certification plateforme</h2>
            </div>
            <AppInput v-model="certifyUserId" label="ID utilisateur" type="number" placeholder="123" />
            <label class="flex items-center gap-2 text-sm text-ink cursor-pointer">
              <input v-model="certifyState" type="checkbox" class="rounded border-line" />
              Certifier (décocher pour retirer)
            </label>
            <div v-if="certifyMessage" class="p-3 bg-accent-light text-sm text-accent">{{ certifyMessage }}</div>
            <div v-if="certifyError" class="p-3 bg-danger-bg text-sm text-danger">{{ certifyError }}</div>
            <AppButton variant="outline" :loading="certifyLoading" @click="handleCertifyUser">
              <UserCheck class="w-4 h-4" />
              Appliquer
            </AppButton>
          </AppCard>
        </DashboardSection>

        <DashboardSection>
          <AppCard class="p-6 space-y-5">
            <div class="flex items-center gap-2">
              <Building2 class="w-5 h-5 text-accent" />
              <h2 class="font-semibold text-ink">Manager d’établissement</h2>
            </div>
            <p class="text-sm text-ink-muted">
              `POST private/institutions/managers` - donne accès au portail <code class="text-xs">/institution</code>.
            </p>
            <div class="grid gap-3 sm:grid-cols-2">
              <AppInput v-model="managerUserId" label="ID utilisateur" type="number" placeholder="36" />
              <AppInput v-model="managerEtabId" label="ID établissement" type="number" placeholder="1" />
            </div>
            <div v-if="managerMessage" class="p-3 bg-accent-light text-sm text-accent">{{ managerMessage }}</div>
            <div v-if="managerError" class="flex gap-2 p-3 bg-danger-bg text-sm text-danger">
              <AlertCircle class="w-4 h-4 shrink-0" /> {{ managerError }}
            </div>
            <AppButton :loading="managerLoading" @click="handleAssignManager">Nommer manager</AppButton>
          </AppCard>
        </DashboardSection>

        <DashboardSection>
          <AppCard class="p-6 space-y-5">
            <div class="flex items-center gap-2">
              <GraduationCap class="w-5 h-5 text-accent" />
              <h2 class="font-semibold text-ink">Validation enseignants</h2>
            </div>
            <AppShimmerList v-if="teachersShimmer" variant="teacher" :count="4" />
            <div v-else-if="!teacherStore.teachers.length" class="text-sm text-ink-muted">
              Aucun enseignant listé.
            </div>
            <div v-else class="divide-y divide-line border border-line max-h-64 overflow-y-auto">
              <div
                v-for="t in teacherStore.teachers"
                :key="t.teacherId"
                class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 text-sm"
              >
                <div>
                  <p class="font-medium text-ink">{{ t.departement || 'Enseignant' }} #{{ t.teacherId }}</p>
                  <p class="text-xs text-ink-muted">{{ t.gender || '-' }}</p>
                </div>
                <AppButton
                  size="sm"
                  variant="outline"
                  @click="
                    teacherValidateId = String(t.teacherId);
                    teacherValidateState = true;
                    handleValidateTeacher()
                  "
                >
                  Valider
                </AppButton>
              </div>
            </div>
            <div class="space-y-3 pt-4 border-t border-line">
              <AppInput v-model="teacherValidateId" label="ID enseignant" type="number" />
              <label class="flex items-center gap-2 text-sm cursor-pointer">
                <input v-model="teacherValidateState" type="checkbox" class="rounded border-line" />
                Valider (décocher pour retirer)
              </label>
              <div v-if="teacherValidateMessage" class="p-3 bg-accent-light text-sm text-accent">
                {{ teacherValidateMessage }}
              </div>
              <div v-if="teacherValidateError" class="p-3 bg-danger-bg text-sm text-danger">
                {{ teacherValidateError }}
              </div>
              <AppButton variant="outline" :loading="teacherStore.loading" @click="handleValidateTeacher">
                Appliquer
              </AppButton>
            </div>
          </AppCard>
        </DashboardSection>

        <DashboardSection>
          <AppCard class="p-6 space-y-4">
            <h2 class="font-semibold text-ink">Récupérer un compte</h2>
            <AppInput v-model="recoverUserId" label="ID utilisateur" type="number" />
            <div v-if="recoverMessage" class="p-3 bg-accent-light text-sm text-accent">{{ recoverMessage }}</div>
            <div v-if="recoverError" class="p-3 bg-danger-bg text-sm text-danger">{{ recoverError }}</div>
            <AppButton variant="outline" :loading="recoverLoading" @click="handleRecoverUser">
              Récupérer
            </AppButton>
            <AppBadge variant="muted">Action sensible</AppBadge>
          </AppCard>
        </DashboardSection>
      </template>
    </div>
  </DashboardPage>
</template>
