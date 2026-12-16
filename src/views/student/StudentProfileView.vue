<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { useStudentStore } from '@/stores/students'
import { useClassroomStore } from '@/stores/classrooms'
import { useEvaluationStore } from '@/stores/evaluations'
import { useAccountSettingsStore } from '@/stores/accountSettings'
import { GENDER_OPTIONS, useStudentProfilePageStore } from '@/stores/studentProfilePage'
import { isApiEnabled } from '@/config/features'
import { getInitials } from '@/utils/auth'
import { dismissKeyboard } from '@/utils/form'
import DashboardPage from '@/components/layout/DashboardPage.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppSelect from '@/components/ui/AppSelect.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppModal from '@/components/ui/AppModal.vue'
import AppStepper from '@/components/ui/AppStepper.vue'
import AppShimmerSettings from '@/components/loading/AppShimmerSettings.vue'
import StudentAcademicAffiliationCard from '@/components/institution/StudentAcademicAffiliationCard.vue'
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Building2,
  ChevronLeft,
  ChevronRight,
  Mail,
  MapPin,
  Phone,
  UserRound,
} from '@lucide/vue'
import { appToast } from '@/utils/toast'

const router = useRouter()
const auth = useAuthStore()
const studentStore = useStudentStore()
const classroomStore = useClassroomStore()
const evaluationStore = useEvaluationStore()
const pageStore = useStudentProfilePageStore()
const accountStore = useAccountSettingsStore()

const {
  ready,
  saving,
  error,
  success,
  promotionId,
  classroomId,
  etablissementId,
  matricule,
  gender,
  etablissementOptions,
  promotionOptions,
  classroomOptions,
  promotionLabel,
  classroomLabel,
  etablissementLabel,
} = storeToRefs(pageStore)

const {
  changeLoading,
  deleteLoading,
  changeError,
  deleteError,
  newPassword,
  confirmPassword,
  deleteConfirm,
} = storeToRefs(accountStore)

const step = ref(0)
const steps = ['Salle', 'Parcours', 'Identité', 'Confirmer']
const showPasswordModal = ref(false)
const showDeleteModal = ref(false)
const avatarError = ref('')
const avatarUploading = ref(false)

const apiMode = computed(() => isApiEnabled())
const user = computed(() => auth.currentUser)
const loginStudent = computed(() => auth.studentProfile)
const avatarUrl = computed(() => user.value?.image || user.value?.images || '')
const initials = computed(() => {
  const u = user.value
  if (!u) return '?'
  return getInitials(u.firstName, u.lastName)
})
const displayName = computed(() => {
  const u = user.value
  if (!u) return ''
  return `${u.firstName} ${u.lastName}`.trim()
})
const handle = computed(() => {
  const raw = user.value?.studentId?.trim()
  if (!raw) return ''
  return raw.startsWith('@') ? raw : `@${raw}`
})

const hasProfile = computed(
  () =>
    !!studentStore.myProfile?.studentId ||
    !!loginStudent.value?.studentId ||
    !!auth.currentUser?.hasStudentProfile ||
    !!auth.currentUser?.studentProfileId,
)

const studentRef = computed(
  () =>
    loginStudent.value?.studentId ||
    user.value?.studentProfileId ||
    studentStore.myProfile?.studentId ||
    null,
)

const academic = computed(() => user.value?.studentAcademicAffiliation)

const sessionStats = computed(() => {
  const id = user.value?.id
  if (!id) return { total: 0, submitted: 0 }
  const sessions = evaluationStore.getSessionsForStudent(id)
  return {
    total: sessions.length,
    submitted: sessions.filter(
      (s) => s.status === 'submitted' || s.apiSubmissionId != null || !!s.submittedAt,
    ).length,
  }
})

const stepHint = computed(() => {
  if (step.value === 0) return 'Choisissez la salle de votre enseignant.'
  if (step.value === 1) return 'Promotion et établissement.'
  if (step.value === 2) return 'Matricule et genre (optionnels).'
  return 'Vérifiez puis créez votre profil.'
})

onMounted(() => {
  void pageStore.bootstrap()
})

function validateStep(): boolean {
  error.value = ''
  if (step.value === 0) {
    if (!classroomId.value) {
      appToast.warning('Choisissez une salle.')
      return false
    }
  }
  if (step.value === 1) {
    if (!promotionId.value) {
      appToast.warning('Choisissez une promotion.')
      return false
    }
  }
  return true
}

function nextStep() {
  dismissKeyboard()
  if (!validateStep()) return
  if (step.value < steps.length - 1) {
    step.value += 1
    return
  }
  void handleSubmit()
}

function prevStep() {
  error.value = ''
  if (step.value > 0) step.value -= 1
}

async function handleSubmit() {
  dismissKeyboard()
  if (hasProfile.value) {
    success.value = 'Profil étudiant déjà actif.'
    return
  }
  if (!validateStep()) return
  const result = await pageStore.createProfile()
  if (result.ok) {
    setTimeout(() => router.push('/student'), 1200)
  }
}

async function onAvatarSelected(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  avatarError.value = ''
  avatarUploading.value = true
  const result = await auth.uploadProfileImage(file)
  avatarUploading.value = false
  if (!result.ok) {
    avatarError.value = result.error
  } else {
    appToast.success('Photo de profil mise à jour.')
  }
  input.value = ''
}

function openPasswordModal() {
  accountStore.resetPasswordForm()
  showPasswordModal.value = true
}

function openDeleteModal() {
  accountStore.resetDeleteForm()
  showDeleteModal.value = true
}

async function handleChangePassword() {
  const result = await accountStore.changePassword()
  if (result.ok) {
    showPasswordModal.value = false
    await router.replace({ path: '/login', query: { message: result.redirectMessage } })
  }
}

async function handleDeleteAccount() {
  const result = await accountStore.deleteAccount()
  if (result.ok) {
    showDeleteModal.value = false
    await router.push({ path: '/login', query: { message: result.redirectMessage } })
  }
}

async function handleDeactivateAccount() {
  if (
    !window.confirm(
      'Désactiver votre compte ? Une reconnexion réactivera le compte.',
    )
  ) {
    return
  }
  const result = await accountStore.deactivateAccount()
  if (result.ok) {
    await router.push({ path: '/login', query: { message: result.redirectMessage } })
  }
}
</script>

<template>
  <DashboardPage>
    <div class="student-profile">
      <AppShimmerSettings v-if="!ready" />

      <template v-else>
        <section class="student-profile__hero">
          <div class="student-profile__hero-main">
            <div class="student-profile__avatar-wrap">
              <label
                class="student-profile__avatar"
                :class="{ 'is-uploading': avatarUploading }"
                :title="apiMode ? 'Changer la photo de profil' : undefined"
              >
                <img
                  v-if="avatarUrl"
                  :src="avatarUrl"
                  :alt="displayName"
                  class="student-profile__avatar-img"
                  referrerpolicy="no-referrer"
                />
                <span v-else>{{ initials }}</span>
                <span v-if="apiMode" class="student-profile__avatar-overlay" aria-hidden="true">
                  <FontAwesomeIcon icon="camera" />
                </span>
                <input
                  v-if="apiMode"
                  type="file"
                  accept="image/*"
                  class="sr-only"
                  :disabled="avatarUploading"
                  @change="onAvatarSelected"
                />
              </label>
            </div>

            <div class="student-profile__intro">
              <p class="student-profile__eyebrow">Espace étudiant</p>
              <h1 class="student-profile__name">{{ displayName || 'Profil étudiant' }}</h1>
              <p v-if="handle" class="student-profile__handle">{{ handle }}</p>
              <div class="student-profile__chips">
                <AppBadge v-if="hasProfile" variant="brand">Profil actif</AppBadge>
                <AppBadge v-if="user?.certified" variant="success">Certifié</AppBadge>
                <AppBadge v-if="studentRef" variant="muted">Étudiant #{{ studentRef }}</AppBadge>
                <AppBadge
                  v-if="academic"
                  :variant="academic.status === 'verified' ? 'success' : 'warning'"
                >
                  Parcours {{ academic.status === 'verified' ? 'validé' : 'en attente' }}
                </AppBadge>
              </div>
              <p v-if="avatarError" class="student-profile__avatar-error">{{ avatarError }}</p>
            </div>
          </div>

          <div class="student-profile__hero-actions">
            <AppButton variant="outline" to="/student">
              Tableau de bord
              <ArrowRight class="w-4 h-4" />
            </AppButton>
            <AppButton variant="ghost" to="/account">Compte et espaces</AppButton>
          </div>
        </section>

        <div class="student-profile__metrics">
          <RouterLink to="/student" class="student-profile__metric">
            <span class="student-profile__metric-value">{{ sessionStats.total }}</span>
            <span class="student-profile__metric-label">Sessions</span>
          </RouterLink>
          <RouterLink to="/student" class="student-profile__metric">
            <span class="student-profile__metric-value">{{ sessionStats.submitted }}</span>
            <span class="student-profile__metric-label">Soumises</span>
          </RouterLink>
          <div class="student-profile__metric">
            <span class="student-profile__metric-value">{{ hasProfile ? 'OK' : '—' }}</span>
            <span class="student-profile__metric-label">Profil</span>
          </div>
        </div>

        <!-- Création profil : stepper type inscription -->
        <article
          v-if="apiMode && !hasProfile"
          class="student-profile__card student-profile__card--accent student-profile__create"
        >
          <div class="mb-6">
            <p class="student-profile__card-kicker">Activation</p>
            <h2 class="student-profile__card-title">Créer le profil étudiant</h2>
            <p class="mt-2 text-sm text-ink-muted leading-relaxed">
              Étape {{ step + 1 }} sur {{ steps.length }} · {{ stepHint }}
            </p>
          </div>

          <AppStepper :steps="steps" :current="step" />

          <Transition name="step" mode="out-in">
            <div v-if="step === 0" key="0" class="space-y-4">
              <AppSelect
                :model-value="classroomId"
                label="Salle"
                required
                placeholder="Choisir une salle"
                :options="classroomOptions"
                :error="
                  classroomOptions.length === 0
                    ? 'Aucune salle disponible pour le moment.'
                    : undefined
                "
                @update:model-value="pageStore.setClassroomId"
              />
            </div>

            <div v-else-if="step === 1" key="1" class="space-y-4">
              <AppSelect
                v-model="promotionId"
                label="Promotion"
                required
                placeholder="Choisir une promotion"
                :options="promotionOptions"
              />
              <AppSelect
                v-if="etablissementOptions.length"
                v-model="etablissementId"
                label="Établissement"
                placeholder="Choisir un établissement"
                :options="etablissementOptions"
              />
            </div>

            <div v-else-if="step === 2" key="2" class="space-y-4">
              <AppInput
                v-model="matricule"
                label="Matricule"
                placeholder="N° étudiant (optionnel)"
              />
              <AppSelect
                v-model="gender"
                label="Genre"
                placeholder="Choisir…"
                :options="[...GENDER_OPTIONS]"
              />
            </div>

            <div v-else key="3" class="space-y-4">
              <dl class="student-profile__summary">
                <div>
                  <dt>Salle</dt>
                  <dd>{{ classroomLabel }}</dd>
                </div>
                <div>
                  <dt>Promotion</dt>
                  <dd>{{ promotionLabel }}</dd>
                </div>
                <div v-if="etablissementId">
                  <dt>Établissement</dt>
                  <dd>{{ etablissementLabel }}</dd>
                </div>
                <div>
                  <dt>Matricule</dt>
                  <dd>{{ matricule || 'Non renseigné' }}</dd>
                </div>
                <div>
                  <dt>Genre</dt>
                  <dd>
                    {{
                      GENDER_OPTIONS.find((g) => g.value === gender)?.label ||
                      gender ||
                      'Non renseigné'
                    }}
                  </dd>
                </div>
              </dl>
            </div>
          </Transition>

          <div v-if="success" class="p-3 mt-4 bg-accent-light text-sm text-accent">{{ success }}</div>
          <div v-if="error" class="flex gap-2 p-3 mt-4 bg-danger-bg text-sm text-danger">
            <AlertCircle class="w-4 h-4 shrink-0" /> {{ error }}
          </div>

          <div class="flex gap-3 mt-8">
            <AppButton v-if="step > 0" type="button" variant="outline" class="flex-1" @click="prevStep">
              <ChevronLeft class="w-4 h-4" />
              Retour
            </AppButton>
            <AppButton
              class="flex-1"
              type="button"
              :loading="saving || studentStore.loading || classroomStore.loading"
              @click="nextStep"
            >
              <template v-if="step < steps.length - 1">
                Continuer
                <ChevronRight class="w-4 h-4" />
              </template>
              <template v-else>
                <BookOpen class="w-4 h-4" />
                Créer mon profil
              </template>
            </AppButton>
          </div>
        </article>

        <div v-else class="student-profile__grid">
          <div class="student-profile__col">
            <StudentAcademicAffiliationCard />

            <article v-if="user" class="student-profile__card">
              <header class="student-profile__card-head">
                <div>
                  <p class="student-profile__card-kicker">Identité</p>
                  <h2 class="student-profile__card-title">Coordonnées</h2>
                </div>
                <UserRound class="student-profile__card-icon" aria-hidden="true" />
              </header>
              <dl class="student-profile__dl">
                <div class="student-profile__dl-row">
                  <dt><Mail class="w-3.5 h-3.5" /> E-mail</dt>
                  <dd>{{ user.email }}</dd>
                </div>
                <div class="student-profile__dl-row">
                  <dt><Phone class="w-3.5 h-3.5" /> Téléphone</dt>
                  <dd>{{ user.phone || 'Non renseigné' }}</dd>
                </div>
                <div class="student-profile__dl-row">
                  <dt><MapPin class="w-3.5 h-3.5" /> Ville</dt>
                  <dd>{{ user.city || 'Non renseigné' }}</dd>
                </div>
                <div class="student-profile__dl-row">
                  <dt><Building2 class="w-3.5 h-3.5" /> Institution</dt>
                  <dd>{{ user.institution || etablissementLabel || 'Non renseigné' }}</dd>
                </div>
              </dl>
            </article>
          </div>

          <div class="student-profile__col">
            <article v-if="!apiMode" class="student-profile__card">
              <header class="student-profile__card-head">
                <div>
                  <p class="student-profile__card-kicker">Parcours</p>
                  <h2 class="student-profile__card-title">Profil étudiant</h2>
                </div>
              </header>
              <p class="student-profile__muted">
                Activez le mode API pour enregistrer un profil étudiant.
              </p>
            </article>

            <article v-else-if="hasProfile" class="student-profile__card">
              <header class="student-profile__card-head">
                <div>
                  <p class="student-profile__card-kicker">Parcours</p>
                  <h2 class="student-profile__card-title">Fiche étudiant</h2>
                </div>
                <BookOpen class="student-profile__card-icon" aria-hidden="true" />
              </header>
              <dl class="student-profile__dl">
                <div class="student-profile__dl-row">
                  <dt>Promotion</dt>
                  <dd>{{ promotionLabel }}</dd>
                </div>
                <div class="student-profile__dl-row">
                  <dt>Salle</dt>
                  <dd>{{ classroomLabel }}</dd>
                </div>
                <div class="student-profile__dl-row">
                  <dt>Établissement</dt>
                  <dd>{{ etablissementLabel }}</dd>
                </div>
                <div class="student-profile__dl-row">
                  <dt>Matricule</dt>
                  <dd>{{ matricule || 'Non renseigné' }}</dd>
                </div>
                <div class="student-profile__dl-row">
                  <dt>Genre</dt>
                  <dd>
                    {{
                      GENDER_OPTIONS.find((g) => g.value === gender)?.label ||
                      gender ||
                      'Non renseigné'
                    }}
                  </dd>
                </div>
              </dl>
            </article>

            <article v-if="apiMode" class="student-profile__card">
              <header class="student-profile__card-head">
                <div>
                  <p class="student-profile__card-kicker">Sécurité</p>
                  <h2 class="student-profile__card-title">Compte</h2>
                </div>
                <FontAwesomeIcon icon="shield-halved" class="student-profile__card-icon" aria-hidden="true" />
              </header>
              <p class="student-profile__muted mb-5">
                Mot de passe, désactivation temporaire ou suppression définitive.
              </p>
              <div class="student-profile__icon-actions" role="group" aria-label="Actions de sécurité">
                <button type="button" class="student-profile__icon-action" @click="openPasswordModal">
                  <span class="student-profile__icon-action-glyph" aria-hidden="true">
                    <FontAwesomeIcon icon="key" />
                  </span>
                  <span class="student-profile__icon-action-label">Mot de passe</span>
                </button>
                <button
                  type="button"
                  class="student-profile__icon-action student-profile__icon-action--warn"
                  :disabled="deleteLoading"
                  @click="handleDeactivateAccount"
                >
                  <span class="student-profile__icon-action-glyph" aria-hidden="true">
                    <FontAwesomeIcon icon="pause-circle" />
                  </span>
                  <span class="student-profile__icon-action-label">Désactiver</span>
                </button>
                <button
                  type="button"
                  class="student-profile__icon-action student-profile__icon-action--danger"
                  @click="openDeleteModal"
                >
                  <span class="student-profile__icon-action-glyph" aria-hidden="true">
                    <FontAwesomeIcon icon="trash" />
                  </span>
                  <span class="student-profile__icon-action-label">Supprimer</span>
                </button>
              </div>
              <div v-if="deleteError" class="mt-4 p-3 bg-danger-bg text-sm text-danger">
                {{ deleteError }}
              </div>
            </article>
          </div>
        </div>
      </template>
    </div>

    <AppModal v-if="showPasswordModal" title="Changer le mot de passe" @close="showPasswordModal = false">
      <form class="space-y-4" @submit.prevent="handleChangePassword">
        <p class="text-sm text-ink-muted">
          Choisissez un mot de passe sécurisé (8 caractères min., lettres et chiffres).
        </p>
        <AppInput
          v-model="newPassword"
          label="Nouveau mot de passe"
          type="password"
          autocomplete="new-password"
          required
        />
        <AppInput
          v-model="confirmPassword"
          label="Confirmer"
          type="password"
          autocomplete="new-password"
          required
        />
        <div v-if="changeError" class="flex gap-2 p-3 bg-danger-bg text-sm text-danger">
          <AlertCircle class="w-4 h-4 shrink-0" /> {{ changeError }}
        </div>
        <div class="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
          <AppButton type="button" variant="outline" @click="showPasswordModal = false">
            Annuler
          </AppButton>
          <AppButton type="submit" :loading="changeLoading">Enregistrer</AppButton>
        </div>
      </form>
    </AppModal>

    <AppModal v-if="showDeleteModal" title="Supprimer le compte" @close="showDeleteModal = false">
      <form class="space-y-4" @submit.prevent="handleDeleteAccount">
        <p class="text-sm text-ink-muted">
          Cette action est irréversible. Toutes vos données seront supprimées.
        </p>
        <AppInput
          v-model="deleteConfirm"
          label="Tapez SUPPRIMER pour confirmer"
          placeholder="SUPPRIMER"
          required
        />
        <div v-if="deleteError" class="p-3 bg-danger-bg text-sm text-danger">{{ deleteError }}</div>
        <div class="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
          <AppButton type="button" variant="outline" @click="showDeleteModal = false">Annuler</AppButton>
          <AppButton type="submit" variant="danger" :loading="deleteLoading">
            Supprimer mon compte
          </AppButton>
        </div>
      </form>
    </AppModal>
  </DashboardPage>
</template>

<style scoped>
.student-profile {
  width: min(72rem, 100%);
  margin-inline: auto;
  padding: 0.25rem 0 2rem;
}

.student-profile__hero {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
  margin-bottom: 1.15rem;
  padding: 1.15rem 1rem;
  border: 1px solid color-mix(in srgb, var(--color-brand-dark) 12%, transparent);
  background:
    linear-gradient(135deg, rgb(25 118 210 / 0.08), transparent 42%),
    #fff;
}

@media (min-width: 768px) {
  .student-profile__hero {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    padding: 1.6rem 1.5rem;
    margin-bottom: 1.25rem;
  }
}

.student-profile__hero-main {
  display: flex;
  align-items: flex-start;
  gap: 0.9rem;
  min-width: 0;
}

.student-profile__avatar-wrap {
  position: relative;
  flex-shrink: 0;
}

.student-profile__avatar {
  position: relative;
  width: 4rem;
  height: 4rem;
  overflow: hidden;
  display: grid;
  place-items: center;
  border: 2px solid #fff;
  border-radius: 999px;
  background: linear-gradient(145deg, var(--color-brand), var(--color-brand-dark));
  color: #fff;
  font-family: var(--font-display);
  font-size: 1.05rem;
  font-weight: 700;
  box-shadow: 0 10px 28px rgb(13 71 161 / 0.2);
  cursor: pointer;
}

.student-profile__avatar.is-uploading {
  opacity: 0.65;
  pointer-events: none;
}

@media (min-width: 640px) {
  .student-profile__avatar {
    width: 4.5rem;
    height: 4.5rem;
    font-size: 1.15rem;
  }
}

.student-profile__avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.student-profile__avatar-overlay {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgb(13 71 161 / 0.45);
  color: #fff;
  font-size: 1rem;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.student-profile__avatar:hover .student-profile__avatar-overlay,
.student-profile__avatar:focus-within .student-profile__avatar-overlay {
  opacity: 1;
}

.student-profile__avatar-error {
  margin: 0.55rem 0 0;
  font-size: 0.78rem;
  color: var(--color-danger, #b91c1c);
}

.student-profile__intro {
  min-width: 0;
}

.student-profile__eyebrow {
  margin: 0 0 0.3rem;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--color-brand);
}

.student-profile__name {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(1.4rem, 4.5vw, 2rem);
  font-weight: 750;
  letter-spacing: -0.035em;
  line-height: 1.15;
  color: var(--color-brand-dark);
  overflow-wrap: anywhere;
}

.student-profile__handle {
  margin: 0.35rem 0 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.8rem;
  color: var(--color-ink-muted);
}

.student-profile__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.75rem;
}

.student-profile__hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.student-profile__metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1px;
  margin-bottom: 1.15rem;
  border: 1px solid color-mix(in srgb, var(--color-brand-dark) 12%, transparent);
  background: color-mix(in srgb, var(--color-brand-dark) 12%, transparent);
  overflow: hidden;
}

.student-profile__metric {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 1rem 0.75rem;
  background: #fff;
  text-decoration: none;
  color: inherit;
}

.student-profile__metric-value {
  font-family: var(--font-display);
  font-size: 1.35rem;
  font-weight: 750;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
  color: var(--color-brand-dark);
}

.student-profile__metric-label {
  font-size: 0.68rem;
  font-weight: 650;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-ink-muted);
}

.student-profile__grid {
  display: grid;
  gap: 1rem;
}

@media (min-width: 960px) {
  .student-profile__grid {
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
    gap: 1.15rem;
    align-items: start;
  }
}

.student-profile__col {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 0;
}

.student-profile__card {
  padding: 1.15rem 1rem 1.2rem;
  border: 1px solid color-mix(in srgb, var(--color-brand-dark) 12%, transparent);
  background: #fff;
  box-shadow: 0 12px 32px rgb(13 47 92 / 0.04);
}

.student-profile__create {
  margin-bottom: 1rem;
  width: 100%;
}

@media (min-width: 640px) {
  .student-profile__card {
    padding: 1.25rem 1.2rem 1.3rem;
  }
}

.student-profile__card--accent {
  background: linear-gradient(180deg, #f7faff 0%, #fff 48%);
}

.student-profile__card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.student-profile__card-kicker {
  margin: 0 0 0.25rem;
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--color-brand-dark) 45%, transparent);
}

.student-profile__card-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.05rem;
  font-weight: 650;
  letter-spacing: -0.02em;
  color: var(--color-brand-dark);
}

.student-profile__card-icon {
  width: 1.15rem;
  height: 1.15rem;
  color: var(--color-brand);
  flex-shrink: 0;
}

.student-profile__muted {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.6;
  color: var(--color-ink-muted);
}

.student-profile__dl {
  margin: 0;
}

.student-profile__dl-row {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.3rem;
  padding: 0.8rem 0;
  border-top: 1px solid color-mix(in srgb, var(--color-brand-dark) 8%, transparent);
}

@media (min-width: 480px) {
  .student-profile__dl-row {
    grid-template-columns: minmax(6.5rem, 9rem) minmax(0, 1fr);
    gap: 0.75rem 1rem;
  }
}

.student-profile__dl-row:first-child {
  border-top: 0;
  padding-top: 0.15rem;
}

.student-profile__dl-row dt {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-ink-muted);
}

.student-profile__dl-row dd {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 550;
  color: var(--color-brand-dark);
  overflow-wrap: anywhere;
}

.student-profile__summary {
  margin: 0;
  display: grid;
  gap: 0.65rem;
}

.student-profile__summary > div {
  display: grid;
  gap: 0.2rem;
  padding-bottom: 0.65rem;
  border-bottom: 1px solid color-mix(in srgb, var(--color-brand-dark) 8%, transparent);
}

.student-profile__summary dt {
  margin: 0;
  font-size: 0.7rem;
  font-weight: 650;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-ink-muted);
}

.student-profile__summary dd {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--color-brand-dark);
  overflow-wrap: anywhere;
}

.student-profile__icon-actions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.5rem;
}

.student-profile__icon-action {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.45rem;
  margin: 0;
  padding: 0.85rem 0.4rem;
  border: 1px solid color-mix(in srgb, var(--color-brand-dark) 12%, transparent);
  background: #fbfcfe;
  color: var(--color-brand-dark);
  cursor: pointer;
  transition:
    background 0.15s ease,
    border-color 0.15s ease;
}

.student-profile__icon-action:hover:not(:disabled) {
  background: #f7faff;
  border-color: color-mix(in srgb, var(--color-brand) 35%, transparent);
}

.student-profile__icon-action:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.student-profile__icon-action-glyph {
  display: grid;
  place-items: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-brand) 10%, white);
  color: var(--color-brand);
  font-size: 1rem;
}

.student-profile__icon-action--warn .student-profile__icon-action-glyph {
  background: color-mix(in srgb, #d97706 12%, white);
  color: #b45309;
}

.student-profile__icon-action--danger .student-profile__icon-action-glyph {
  background: color-mix(in srgb, var(--color-danger, #b91c1c) 10%, white);
  color: var(--color-danger, #b91c1c);
}

.student-profile__icon-action-label {
  font-size: 0.72rem;
  font-weight: 650;
  letter-spacing: -0.01em;
  text-align: center;
  line-height: 1.25;
}

.step-enter-active,
.step-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.step-enter-from {
  opacity: 0;
  transform: translateX(12px);
}

.step-leave-to {
  opacity: 0;
  transform: translateX(-12px);
}
</style>
