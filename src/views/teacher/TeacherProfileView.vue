<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { useTeacherStore } from '@/stores/teachers'
import { useEvaluationStore } from '@/stores/evaluations'
import { GENDER_OPTIONS, useTeacherProfilePageStore } from '@/stores/teacherProfilePage'
import { useAccountSettingsStore } from '@/stores/accountSettings'
import { isApiEnabled } from '@/config/features'
import { getInitials } from '@/utils/auth'
import { dismissKeyboard } from '@/utils/form'
import DashboardPage from '@/components/layout/DashboardPage.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppSelect from '@/components/ui/AppSelect.vue'
import AppTextarea from '@/components/ui/AppTextarea.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppModal from '@/components/ui/AppModal.vue'
import AppShimmerSettings from '@/components/loading/AppShimmerSettings.vue'
import InstitutionAffiliationCard from '@/components/institution/InstitutionAffiliationCard.vue'
import {
  AlertCircle,
  ArrowRight,
  Building2,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  Shield,
  UserRound,
} from '@lucide/vue'

const router = useRouter()
const auth = useAuthStore()
const teacherStore = useTeacherStore()
const evaluationStore = useEvaluationStore()
const pageStore = useTeacherProfilePageStore()
const accountStore = useAccountSettingsStore()

const {
  ready,
  saving,
  error,
  success,
  departement,
  gender,
  justificatif,
  typeTeacherId,
  etablisementId,
  requestInstitutionValidation,
  etablissementOptions,
  teacherTypeOptions,
  typeTeacherLabel,
  selectedEtablissementLabel,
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

const showPasswordModal = ref(false)
const showDeleteModal = ref(false)

const user = computed(() => auth.currentUser)
const loginTeacher = computed(() => auth.teacherProfile)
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
    !!teacherStore.myProfile?.teacherId ||
    !!loginTeacher.value?.teacherId ||
    !!auth.currentUser?.hasTeacherProfile ||
    !!auth.currentUser?.teacherProfileId,
)

const teacherRef = computed(
  () =>
    loginTeacher.value?.teacherId ||
    user.value?.teacherProfileId ||
    teacherStore.myProfile?.teacherId ||
    null,
)

const evalStats = computed(() => {
  const id = user.value?.id
  if (!id) return { total: 0, active: 0, submissions: 0 }
  const evals = evaluationStore.getTeacherEvaluationsSorted(id)
  const sessions = evaluationStore.getSessionsForTeacher(id)
  return {
    total: evals.length,
    active: evals.filter((e) => e.status === 'active').length,
    submissions: sessions.filter(
      (s) => s.status === 'submitted' || s.apiSubmissionId != null || !!s.submittedAt,
    ).length,
  }
})

onMounted(() => {
  void pageStore.bootstrap()
  if (isApiEnabled()) void evaluationStore.syncFromApi()
})

async function handleSubmit() {
  dismissKeyboard()
  if (hasProfile.value) {
    success.value = 'Profil enseignant déjà actif.'
    return
  }
  const result = await pageStore.createProfile()
  if (result.ok) {
    setTimeout(() => router.push('/teacher'), 1000)
  }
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
      'Désactiver votre compte ? Vos évaluations ne seront plus visibles. Une reconnexion réactivera le compte.',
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
    <div class="teacher-profile">
      <AppShimmerSettings v-if="!ready" />

      <template v-else>
        <section class="teacher-profile__hero">
          <div class="teacher-profile__hero-main">
            <div class="teacher-profile__avatar" aria-hidden="true">
              <img
                v-if="avatarUrl"
                :src="avatarUrl"
                :alt="displayName"
                class="teacher-profile__avatar-img"
                referrerpolicy="no-referrer"
              />
              <span v-else>{{ initials }}</span>
            </div>
            <div class="teacher-profile__intro">
              <p class="teacher-profile__eyebrow">Espace enseignant</p>
              <h1 class="teacher-profile__name">{{ displayName || 'Profil enseignant' }}</h1>
              <p v-if="handle" class="teacher-profile__handle">{{ handle }}</p>
              <div class="teacher-profile__chips">
                <AppBadge v-if="hasProfile" variant="brand">Profil actif</AppBadge>
                <AppBadge v-if="user?.certified" variant="success">Certifié</AppBadge>
                <AppBadge v-if="user?.premium" variant="brand">Premium</AppBadge>
                <AppBadge v-if="teacherRef" variant="muted">Enseignant #{{ teacherRef }}</AppBadge>
              </div>
            </div>
          </div>

          <div class="teacher-profile__hero-actions">
            <RouterLink to="/teacher">
              <AppButton variant="outline">
                Tableau de bord
                <ArrowRight class="w-4 h-4" />
              </AppButton>
            </RouterLink>
            <RouterLink to="/account">
              <AppButton variant="ghost">Compte et espaces</AppButton>
            </RouterLink>
          </div>
        </section>

        <div class="teacher-profile__metrics">
          <RouterLink to="/teacher/evaluations" class="teacher-profile__metric">
            <span class="teacher-profile__metric-value">{{ evalStats.total }}</span>
            <span class="teacher-profile__metric-label">Évaluations</span>
          </RouterLink>
          <RouterLink to="/teacher/evaluations" class="teacher-profile__metric">
            <span class="teacher-profile__metric-value">{{ evalStats.active }}</span>
            <span class="teacher-profile__metric-label">Actives</span>
          </RouterLink>
          <RouterLink to="/teacher/submissions" class="teacher-profile__metric">
            <span class="teacher-profile__metric-value">{{ evalStats.submissions }}</span>
            <span class="teacher-profile__metric-label">Soumissions</span>
          </RouterLink>
        </div>

        <div class="teacher-profile__grid">
          <div class="teacher-profile__col">
            <article v-if="user" class="teacher-profile__card">
              <header class="teacher-profile__card-head">
                <div>
                  <p class="teacher-profile__card-kicker">Identité</p>
                  <h2 class="teacher-profile__card-title">Coordonnées</h2>
                </div>
                <UserRound class="teacher-profile__card-icon" aria-hidden="true" />
              </header>
              <dl class="teacher-profile__dl">
                <div class="teacher-profile__dl-row">
                  <dt><Mail class="w-3.5 h-3.5" /> E-mail</dt>
                  <dd>{{ user.email }}</dd>
                </div>
                <div class="teacher-profile__dl-row">
                  <dt><Phone class="w-3.5 h-3.5" /> Téléphone</dt>
                  <dd>{{ user.phone || 'Non renseigné' }}</dd>
                </div>
                <div class="teacher-profile__dl-row">
                  <dt><MapPin class="w-3.5 h-3.5" /> Ville</dt>
                  <dd>{{ user.city || 'Non renseigné' }}</dd>
                </div>
                <div class="teacher-profile__dl-row">
                  <dt><Building2 class="w-3.5 h-3.5" /> Institution</dt>
                  <dd>{{ user.institution || selectedEtablissementLabel || 'Non renseigné' }}</dd>
                </div>
              </dl>
            </article>

            <article v-if="!isApiEnabled()" class="teacher-profile__card">
              <header class="teacher-profile__card-head">
                <div>
                  <p class="teacher-profile__card-kicker">Parcours</p>
                  <h2 class="teacher-profile__card-title">Profil enseignant</h2>
                </div>
              </header>
              <p class="teacher-profile__muted">
                Activez le mode API pour enregistrer un profil enseignant.
              </p>
            </article>

            <article v-else-if="hasProfile" class="teacher-profile__card">
              <header class="teacher-profile__card-head">
                <div>
                  <p class="teacher-profile__card-kicker">Parcours</p>
                  <h2 class="teacher-profile__card-title">Fiche enseignant</h2>
                </div>
                <GraduationCap class="teacher-profile__card-icon" aria-hidden="true" />
              </header>
              <dl class="teacher-profile__dl">
                <div class="teacher-profile__dl-row">
                  <dt>Type</dt>
                  <dd>{{ typeTeacherLabel }}</dd>
                </div>
                <div class="teacher-profile__dl-row">
                  <dt>Département</dt>
                  <dd>{{ departement || 'Non renseigné' }}</dd>
                </div>
                <div class="teacher-profile__dl-row">
                  <dt>Genre</dt>
                  <dd>
                    {{ GENDER_OPTIONS.find((g) => g.value === gender)?.label || gender || 'Non renseigné' }}
                  </dd>
                </div>
                <div class="teacher-profile__dl-row teacher-profile__dl-row--stack">
                  <dt>Justificatif</dt>
                  <dd>{{ justificatif || 'Non renseigné' }}</dd>
                </div>
              </dl>
            </article>

            <article v-else class="teacher-profile__card teacher-profile__card--accent">
              <header class="teacher-profile__card-head">
                <div>
                  <p class="teacher-profile__card-kicker">Activation</p>
                  <h2 class="teacher-profile__card-title">Compléter votre fiche</h2>
                </div>
              </header>
              <p class="teacher-profile__muted mb-5">
                Quelques informations pour activer l’espace enseignant et publier des épreuves.
              </p>
              <form class="space-y-5" novalidate @submit.prevent="handleSubmit">
                <AppSelect
                  v-model="typeTeacherId"
                  label="Type d'enseignant"
                  required
                  placeholder="Choisir un type"
                  :options="teacherTypeOptions"
                  :hint="teacherTypeOptions.length ? undefined : 'Aucun type disponible pour le moment.'"
                />
                <AppSelect
                  v-model="etablisementId"
                  label="Université / établissement d'exercice"
                  required
                  placeholder="Choisir un établissement"
                  :options="etablissementOptions"
                />
                <AppInput
                  v-model="departement"
                  label="Département / faculté"
                  required
                  hint="Ex. Droit, Sciences économiques…"
                />
                <label class="flex items-start gap-3 cursor-pointer text-sm text-ink-muted leading-relaxed">
                  <input
                    v-model="requestInstitutionValidation"
                    type="checkbox"
                    class="mt-1 rounded border-line text-accent focus:ring-accent"
                  />
                  <span>
                    Envoyer une <strong class="font-medium text-ink">demande d’affiliation</strong>
                    à cet établissement dès la création du profil (optionnel).
                  </span>
                </label>
                <AppSelect
                  v-model="gender"
                  label="Genre"
                  placeholder="Choisir…"
                  :options="[...GENDER_OPTIONS]"
                  required
                />
                <AppTextarea
                  v-model="justificatif"
                  label="Justificatif"
                  placeholder="Référence administrative (optionnel)"
                  :rows="3"
                />
                <div v-if="success" class="p-3 bg-accent-light text-sm text-accent">{{ success }}</div>
                <div v-if="error" class="flex gap-2 p-3 bg-danger-bg text-sm text-danger">
                  <AlertCircle class="w-4 h-4 shrink-0" /> {{ error }}
                </div>
                <AppButton type="submit" :loading="saving || teacherStore.loading">
                  <GraduationCap class="w-4 h-4" />
                  Créer mon profil enseignant
                </AppButton>
              </form>
            </article>
          </div>

          <div class="teacher-profile__col">
            <InstitutionAffiliationCard
              v-if="hasProfile"
              :profile-etablissement-id="etablisementId"
              :profile-etablissement-label="selectedEtablissementLabel"
            />

            <article class="teacher-profile__card">
              <header class="teacher-profile__card-head">
                <div>
                  <p class="teacher-profile__card-kicker">Sécurité</p>
                  <h2 class="teacher-profile__card-title">Compte</h2>
                </div>
                <Shield class="teacher-profile__card-icon" aria-hidden="true" />
              </header>
              <p class="teacher-profile__muted mb-5">
                Mot de passe, désactivation temporaire ou suppression définitive.
              </p>
              <div class="teacher-profile__icon-actions" role="group" aria-label="Actions de sécurité">
                <button type="button" class="teacher-profile__icon-action" @click="openPasswordModal">
                  <span class="teacher-profile__icon-action-glyph" aria-hidden="true">
                    <FontAwesomeIcon icon="key" />
                  </span>
                  <span class="teacher-profile__icon-action-label">Mot de passe</span>
                </button>
                <button
                  type="button"
                  class="teacher-profile__icon-action teacher-profile__icon-action--warn"
                  @click="handleDeactivateAccount"
                >
                  <span class="teacher-profile__icon-action-glyph" aria-hidden="true">
                    <FontAwesomeIcon icon="pause-circle" />
                  </span>
                  <span class="teacher-profile__icon-action-label">Désactiver</span>
                </button>
                <button
                  type="button"
                  class="teacher-profile__icon-action teacher-profile__icon-action--danger"
                  @click="openDeleteModal"
                >
                  <span class="teacher-profile__icon-action-glyph" aria-hidden="true">
                    <FontAwesomeIcon icon="trash" />
                  </span>
                  <span class="teacher-profile__icon-action-label">Supprimer</span>
                </button>
              </div>
            </article>
          </div>
        </div>
      </template>
    </div>

    <AppModal v-if="showPasswordModal" title="Changer le mot de passe" @close="showPasswordModal = false">
      <form class="space-y-4" @submit.prevent="handleChangePassword">
        <p class="text-sm text-ink-muted">
          Choisissez un nouveau mot de passe sécurisé (8 caractères min., lettres et chiffres).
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
        <div class="flex justify-end gap-2 pt-2">
          <AppButton type="button" variant="outline" @click="showPasswordModal = false">Annuler</AppButton>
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
        <div class="flex justify-end gap-2 pt-2">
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
.teacher-profile {
  width: min(72rem, 100%);
  margin-inline: auto;
  padding: 0.25rem 0 2rem;
}

.teacher-profile__hero {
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
  .teacher-profile__hero {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    padding: 1.6rem 1.5rem;
  }
}

.teacher-profile__hero-main {
  display: flex;
  align-items: flex-start;
  gap: 1rem;
  min-width: 0;
}

.teacher-profile__avatar {
  width: 4rem;
  height: 4rem;
  flex-shrink: 0;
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
  letter-spacing: -0.02em;
  box-shadow: 0 10px 28px rgb(13 71 161 / 0.2);
}

@media (min-width: 640px) {
  .teacher-profile__avatar {
    width: 4.5rem;
    height: 4.5rem;
    font-size: 1.15rem;
  }
}

.teacher-profile__avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.teacher-profile__intro {
  min-width: 0;
}

.teacher-profile__eyebrow {
  margin: 0 0 0.3rem;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--color-brand);
}

.teacher-profile__name {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(1.4rem, 4.5vw, 2rem);
  font-weight: 750;
  letter-spacing: -0.035em;
  line-height: 1.15;
  color: var(--color-brand-dark);
  overflow-wrap: anywhere;
}

.teacher-profile__handle {
  margin: 0.35rem 0 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.85rem;
  color: var(--color-ink-muted);
}

.teacher-profile__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.75rem;
}

.teacher-profile__hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.teacher-profile__hero-actions :deep(a),
.teacher-profile__hero-actions :deep(button) {
  width: 100%;
}

@media (min-width: 480px) {
  .teacher-profile__hero-actions :deep(a),
  .teacher-profile__hero-actions :deep(button) {
    width: auto;
  }
}

.teacher-profile__metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1px;
  margin-bottom: 1.25rem;
  border: 1px solid color-mix(in srgb, var(--color-brand-dark) 12%, transparent);
  background: color-mix(in srgb, var(--color-brand-dark) 12%, transparent);
  overflow: hidden;
}

.teacher-profile__metric {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 1rem 0.9rem;
  background: #fff;
  text-decoration: none;
  transition: background 0.18s ease;
}

.teacher-profile__metric:hover {
  background: #f7faff;
}

.teacher-profile__metric-value {
  font-family: var(--font-display);
  font-size: 1.55rem;
  font-weight: 750;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
  color: var(--color-brand-dark);
}

.teacher-profile__metric-label {
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-ink-muted);
}

.teacher-profile__grid {
  display: grid;
  gap: 1rem;
}

@media (min-width: 960px) {
  .teacher-profile__grid {
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
    gap: 1.15rem;
    align-items: start;
  }
}

.teacher-profile__col {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 0;
}

.teacher-profile__card {
  padding: 1.15rem 1rem 1.2rem;
  border: 1px solid color-mix(in srgb, var(--color-brand-dark) 12%, transparent);
  background: #fff;
  box-shadow: 0 12px 32px rgb(13 47 92 / 0.04);
}

@media (min-width: 640px) {
  .teacher-profile__card {
    padding: 1.25rem 1.2rem 1.3rem;
  }
}

.teacher-profile__card--accent {
  background: linear-gradient(180deg, #f7faff 0%, #fff 48%);
}

.teacher-profile__card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.teacher-profile__card-kicker {
  margin: 0 0 0.25rem;
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--color-brand-dark) 45%, transparent);
}

.teacher-profile__card-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.05rem;
  font-weight: 650;
  letter-spacing: -0.02em;
  color: var(--color-brand-dark);
}

.teacher-profile__card-icon {
  width: 1.15rem;
  height: 1.15rem;
  color: var(--color-brand);
  opacity: 0.85;
}

.teacher-profile__muted {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.6;
  color: var(--color-ink-muted);
}

.teacher-profile__dl {
  margin: 0;
  display: grid;
  gap: 0;
}

.teacher-profile__dl-row {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.3rem;
  padding: 0.8rem 0;
  border-top: 1px solid color-mix(in srgb, var(--color-brand-dark) 8%, transparent);
}

@media (min-width: 480px) {
  .teacher-profile__dl-row {
    grid-template-columns: minmax(6.5rem, 9rem) minmax(0, 1fr);
    gap: 0.75rem 1rem;
  }
}

.teacher-profile__dl-row:first-child {
  border-top: 0;
  padding-top: 0.15rem;
}

.teacher-profile__dl-row--stack {
  grid-template-columns: 1fr;
  gap: 0.35rem;
}

.teacher-profile__dl-row dt {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-ink-muted);
}

.teacher-profile__dl-row dd {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 550;
  color: var(--color-brand-dark);
  overflow-wrap: anywhere;
}

.teacher-profile__icon-actions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.5rem;
}

.teacher-profile__icon-action {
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

.teacher-profile__icon-action:hover {
  background: #f7faff;
  border-color: color-mix(in srgb, var(--color-brand) 35%, transparent);
}

.teacher-profile__icon-action-glyph {
  display: grid;
  place-items: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-brand) 10%, white);
  color: var(--color-brand);
}

.teacher-profile__icon-action--warn .teacher-profile__icon-action-glyph {
  background: color-mix(in srgb, #d97706 12%, white);
  color: #b45309;
}

.teacher-profile__icon-action--danger .teacher-profile__icon-action-glyph {
  background: color-mix(in srgb, var(--color-danger, #b91c1c) 10%, white);
  color: var(--color-danger, #b91c1c);
}

.teacher-profile__icon-action-label {
  font-size: 0.72rem;
  font-weight: 650;
  letter-spacing: -0.01em;
  text-align: center;
  line-height: 1.25;
}
</style>
