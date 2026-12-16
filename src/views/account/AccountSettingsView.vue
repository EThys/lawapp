<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { useAccountSettingsStore } from '@/stores/accountSettings'
import { isApiEnabled } from '@/config/features'
import { getInitials } from '@/utils/auth'
import DashboardPage from '@/components/layout/DashboardPage.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppModal from '@/components/ui/AppModal.vue'
import AppShimmerSettings from '@/components/loading/AppShimmerSettings.vue'
import RoleWorkspaceSwitcher from '@/components/account/RoleWorkspaceSwitcher.vue'
import {
  AlertCircle,
  ArrowRight,
  Shield,
  GraduationCap,
  LayoutDashboard,
  BookOpen,
  Building2,
  UserRound,
  UserPlus,
  CreditCard,
  ChevronRight,
  Mail,
  MapPin,
  Phone,
  Camera,
} from '@lucide/vue'
import { hasInstitutionAccess } from '@/utils/platformAccess'

const router = useRouter()
const auth = useAuthStore()
const accountStore = useAccountSettingsStore()
const {
  pageReady,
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
const avatarError = ref('')

const apiMode = computed(() => isApiEnabled())
const user = computed(() => auth.currentUser)
const showInstitutionAdmin = computed(() => hasInstitutionAccess(user.value))
const activeWorkspace = computed(() => auth.activeWorkspace)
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
const homePath = computed(() => {
  if (user.value?.certified || user.value?.isAdmin) return '/admin'
  if (user.value?.isPartner) return '/partner'
  if (activeWorkspace.value === 'teacher' && auth.hasTeacherQuality) return '/teacher'
  if (activeWorkspace.value === 'student' && auth.hasStudentQuality) return '/student'
  if (auth.hasTeacherQuality) return '/teacher'
  if (auth.hasStudentQuality) return '/student'
  return '/'
})

onMounted(() => {
  pageReady.value = true
})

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
      'Désactiver votre compte ? Vos évaluations ne seront plus visibles. Une reconnexion réactive le compte.',
    )
  ) {
    return
  }
  const result = await accountStore.deactivateAccount()
  if (result.ok) {
    await router.push({ path: '/login', query: { message: result.redirectMessage } })
  }
}

async function onAvatarSelected(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  avatarError.value = ''
  const result = await auth.uploadProfileImage(file)
  if (!result.ok) {
    avatarError.value = result.error
  }
  input.value = ''
}
</script>

<template>
  <DashboardPage>
    <div class="account-page">
      <AppShimmerSettings v-if="!pageReady" />

      <template v-else>
        <section class="account-page__hero">
          <div class="account-page__hero-main">
            <div class="account-page__avatar-wrap">
              <div class="account-page__avatar" aria-hidden="true">
                <img
                  v-if="avatarUrl"
                  :src="avatarUrl"
                  :alt="displayName"
                  class="account-page__avatar-img"
                  referrerpolicy="no-referrer"
                />
                <span v-else>{{ initials }}</span>
              </div>
              <label
                v-if="apiMode"
                class="account-page__avatar-edit"
                title="Changer la photo"
              >
                <Camera class="w-3.5 h-3.5" aria-hidden="true" />
                <span class="sr-only">Changer la photo</span>
                <input type="file" accept="image/*" class="sr-only" @change="onAvatarSelected" />
              </label>
            </div>

            <div class="account-page__intro">
              <p class="account-page__eyebrow">Compte</p>
              <h1 class="account-page__name">{{ displayName || 'Mon compte' }}</h1>
              <p v-if="handle" class="account-page__handle">{{ handle }}</p>
              <p v-else-if="user?.email" class="account-page__handle">{{ user.email }}</p>
              <div class="account-page__chips">
                <AppBadge v-if="auth.hasTeacherQuality" variant="brand">Enseignant</AppBadge>
                <AppBadge v-if="auth.hasStudentQuality" variant="brand">Étudiant</AppBadge>
                <AppBadge v-if="user?.certified" variant="success">Certifié</AppBadge>
                <AppBadge v-if="user?.premium" variant="muted">Premium</AppBadge>
              </div>
              <p v-if="avatarError" class="account-page__avatar-error">{{ avatarError }}</p>
            </div>
          </div>

          <div class="account-page__hero-actions">
            <RouterLink :to="homePath">
              <AppButton variant="outline">
                Tableau de bord
                <ArrowRight class="w-4 h-4" />
              </AppButton>
            </RouterLink>
            <RouterLink v-if="auth.hasTeacherQuality" to="/teacher/profile">
              <AppButton variant="ghost">Profil enseignant</AppButton>
            </RouterLink>
            <RouterLink v-else-if="auth.hasStudentQuality" to="/student/profile">
              <AppButton variant="ghost">Profil étudiant</AppButton>
            </RouterLink>
          </div>
        </section>

        <div
          v-if="user?.certified || user?.isPartner || showInstitutionAdmin || apiMode"
          class="account-page__metrics"
        >
          <RouterLink
            v-if="apiMode"
            to="/account/abonnement"
            class="account-page__metric"
          >
            <span class="account-page__metric-value">
              <CreditCard class="w-5 h-5" aria-hidden="true" />
            </span>
            <span class="account-page__metric-label">Abonnement</span>
          </RouterLink>
          <RouterLink
            v-if="user?.certified"
            to="/admin"
            class="account-page__metric"
          >
            <span class="account-page__metric-value">
              <LayoutDashboard class="w-5 h-5" aria-hidden="true" />
            </span>
            <span class="account-page__metric-label">Super admin</span>
          </RouterLink>
          <RouterLink
            v-if="user?.isPartner"
            to="/partner"
            class="account-page__metric"
          >
            <span class="account-page__metric-value">
              <BookOpen class="w-5 h-5" aria-hidden="true" />
            </span>
            <span class="account-page__metric-label">Partenaire</span>
          </RouterLink>
          <RouterLink
            v-if="showInstitutionAdmin"
            to="/institution"
            class="account-page__metric"
          >
            <span class="account-page__metric-value">
              <Building2 class="w-5 h-5" aria-hidden="true" />
            </span>
            <span class="account-page__metric-label">Université</span>
          </RouterLink>
          <button
            v-if="apiMode"
            type="button"
            class="account-page__metric"
            @click="openPasswordModal"
          >
            <span class="account-page__metric-value">
              <Shield class="w-5 h-5" aria-hidden="true" />
            </span>
            <span class="account-page__metric-label">Sécurité</span>
          </button>
        </div>

        <div class="account-page__grid">
          <div class="account-page__col">
            <article v-if="user" class="account-page__card">
              <header class="account-page__card-head">
                <div>
                  <p class="account-page__card-kicker">Identité</p>
                  <h2 class="account-page__card-title">Coordonnées</h2>
                </div>
                <UserRound class="account-page__card-icon" aria-hidden="true" />
              </header>
              <dl class="account-page__dl">
                <div class="account-page__dl-row">
                  <dt><Mail class="w-3.5 h-3.5" /> E-mail</dt>
                  <dd>{{ user.email }}</dd>
                </div>
                <div class="account-page__dl-row">
                  <dt><Phone class="w-3.5 h-3.5" /> Téléphone</dt>
                  <dd>{{ user.phone || 'Non renseigné' }}</dd>
                </div>
                <div class="account-page__dl-row">
                  <dt><MapPin class="w-3.5 h-3.5" /> Ville</dt>
                  <dd>{{ user.city || 'Non renseigné' }}</dd>
                </div>
                <div class="account-page__dl-row">
                  <dt><Building2 class="w-3.5 h-3.5" /> Institution</dt>
                  <dd>{{ user.institution || 'Non renseigné' }}</dd>
                </div>
              </dl>
            </article>

            <article class="account-page__card">
              <header class="account-page__card-head account-page__card-head--stack">
                <div class="min-w-0">
                  <p class="account-page__card-kicker">Espaces</p>
                  <h2 class="account-page__card-title">Enseignant &amp; étudiant</h2>
                  <p class="account-page__muted mt-1">Un compte, deux tableaux de bord.</p>
                </div>
                <RoleWorkspaceSwitcher
                  v-if="auth.showWorkspaceSwitcher"
                  variant="icons"
                  class="account-page__switch"
                />
              </header>

              <p
                v-if="auth.showWorkspaceSwitcher && !auth.canSwitchWorkspace"
                class="account-page__muted mb-3"
              >
                Activez les deux profils pour basculer librement.
              </p>

              <div class="account-page__spaces">
                <article
                  class="account-page__space"
                  :class="{
                    'is-live': activeWorkspace === 'teacher',
                    'is-muted': !auth.hasTeacherQuality,
                  }"
                >
                  <div class="account-page__space-top">
                    <span class="account-page__space-icon is-teacher" aria-hidden="true">
                      <GraduationCap class="w-5 h-5" />
                    </span>
                    <div class="min-w-0 flex-1">
                      <h3 class="account-page__space-title">Enseignant</h3>
                      <p class="account-page__space-desc">
                        {{ auth.hasTeacherQuality ? 'Évaluations, promotions' : 'Profil à compléter' }}
                      </p>
                    </div>
                    <AppBadge
                      v-if="activeWorkspace === 'teacher' && auth.hasTeacherQuality"
                      variant="success"
                      class="shrink-0"
                    >
                      Ouvert
                    </AppBadge>
                  </div>
                  <div class="account-page__space-actions">
                    <RouterLink v-if="auth.hasTeacherQuality" to="/teacher">
                      <AppButton size="sm" variant="outline">
                        <LayoutDashboard class="w-4 h-4" />
                        Tableau
                      </AppButton>
                    </RouterLink>
                    <RouterLink to="/teacher/profile">
                      <AppButton
                        size="sm"
                        :variant="auth.hasTeacherQuality ? 'outline' : 'primary'"
                      >
                        <UserRound v-if="auth.hasTeacherQuality" class="w-4 h-4" />
                        <UserPlus v-else class="w-4 h-4" />
                        {{ auth.hasTeacherQuality ? 'Profil' : 'Activer' }}
                      </AppButton>
                    </RouterLink>
                  </div>
                </article>

                <article
                  class="account-page__space"
                  :class="{
                    'is-live': activeWorkspace === 'student',
                    'is-muted': !auth.hasStudentQuality,
                  }"
                >
                  <div class="account-page__space-top">
                    <span class="account-page__space-icon is-student" aria-hidden="true">
                      <BookOpen class="w-5 h-5" />
                    </span>
                    <div class="min-w-0 flex-1">
                      <h3 class="account-page__space-title">Étudiant</h3>
                      <p class="account-page__space-desc">
                        {{ auth.hasStudentQuality ? 'Examens, résultats' : 'Profil à compléter' }}
                      </p>
                    </div>
                    <AppBadge
                      v-if="activeWorkspace === 'student' && auth.hasStudentQuality"
                      variant="success"
                      class="shrink-0"
                    >
                      Ouvert
                    </AppBadge>
                  </div>
                  <div class="account-page__space-actions">
                    <RouterLink v-if="auth.hasStudentQuality" to="/student">
                      <AppButton size="sm" variant="outline">
                        <LayoutDashboard class="w-4 h-4" />
                        Tableau
                      </AppButton>
                    </RouterLink>
                    <RouterLink to="/student/profile">
                      <AppButton
                        size="sm"
                        :variant="auth.hasStudentQuality ? 'outline' : 'primary'"
                      >
                        <UserRound v-if="auth.hasStudentQuality" class="w-4 h-4" />
                        <UserPlus v-else class="w-4 h-4" />
                        {{ auth.hasStudentQuality ? 'Profil' : 'Activer' }}
                      </AppButton>
                    </RouterLink>
                  </div>
                </article>
              </div>
            </article>
          </div>

          <div class="account-page__col">
            <article v-if="apiMode" class="account-page__card">
              <header class="account-page__card-head">
                <div>
                  <p class="account-page__card-kicker">Offre</p>
                  <h2 class="account-page__card-title">Abonnement</h2>
                </div>
                <CreditCard class="account-page__card-icon" aria-hidden="true" />
              </header>
              <RouterLink to="/account/abonnement" class="account-page__link">
                <span class="account-page__link-icon" aria-hidden="true">
                  <CreditCard class="w-4 h-4" />
                </span>
                <span class="min-w-0 flex-1">
                  <span class="account-page__link-title">Gérer mon abonnement</span>
                  <span class="account-page__link-desc">Offres, paiements, renouvellement</span>
                </span>
                <ChevronRight class="w-4 h-4 text-ink-faint shrink-0" aria-hidden="true" />
              </RouterLink>
            </article>

            <article v-if="!apiMode" class="account-page__card">
              <header class="account-page__card-head">
                <div>
                  <p class="account-page__card-kicker">Mode</p>
                  <h2 class="account-page__card-title">Démo locale</h2>
                </div>
              </header>
              <p class="account-page__muted">
                Mot de passe et suppression nécessitent le mode API.
              </p>
            </article>

            <article v-if="apiMode" class="account-page__card">
              <header class="account-page__card-head">
                <div>
                  <p class="account-page__card-kicker">Sécurité</p>
                  <h2 class="account-page__card-title">Compte</h2>
                </div>
                <Shield class="account-page__card-icon" aria-hidden="true" />
              </header>
              <p class="account-page__muted mb-5">
                Mot de passe, désactivation temporaire ou suppression définitive.
              </p>
              <div class="account-page__icon-actions" role="group" aria-label="Actions de sécurité">
                <button type="button" class="account-page__icon-action" @click="openPasswordModal">
                  <span class="account-page__icon-action-glyph" aria-hidden="true">
                    <FontAwesomeIcon icon="key" />
                  </span>
                  <span class="account-page__icon-action-label">Mot de passe</span>
                </button>
                <button
                  type="button"
                  class="account-page__icon-action account-page__icon-action--warn"
                  :disabled="deleteLoading"
                  @click="handleDeactivateAccount"
                >
                  <span class="account-page__icon-action-glyph" aria-hidden="true">
                    <FontAwesomeIcon icon="pause-circle" />
                  </span>
                  <span class="account-page__icon-action-label">Désactiver</span>
                </button>
                <button
                  type="button"
                  class="account-page__icon-action account-page__icon-action--danger"
                  @click="openDeleteModal"
                >
                  <span class="account-page__icon-action-glyph" aria-hidden="true">
                    <FontAwesomeIcon icon="trash" />
                  </span>
                  <span class="account-page__icon-action-label">Supprimer</span>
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
          <AppButton type="button" variant="outline" @click="showDeleteModal = false">
            Annuler
          </AppButton>
          <AppButton type="submit" variant="danger" :loading="deleteLoading">
            Supprimer mon compte
          </AppButton>
        </div>
      </form>
    </AppModal>
  </DashboardPage>
</template>

<style scoped>
.account-page {
  width: min(72rem, 100%);
  margin-inline: auto;
  padding: 0.25rem 0 2rem;
}

.account-page__hero {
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
  .account-page__hero {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: 1.25rem;
    padding: 1.6rem 1.5rem;
    margin-bottom: 1.25rem;
  }
}

.account-page__hero-main {
  display: flex;
  align-items: flex-start;
  gap: 0.9rem;
  min-width: 0;
}

.account-page__avatar-wrap {
  position: relative;
  flex-shrink: 0;
}

.account-page__avatar {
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
  letter-spacing: -0.02em;
  box-shadow: 0 10px 28px rgb(13 71 161 / 0.2);
}

@media (min-width: 640px) {
  .account-page__avatar {
    width: 4.5rem;
    height: 4.5rem;
    font-size: 1.15rem;
  }
}

.account-page__avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.account-page__avatar-edit {
  position: absolute;
  right: -0.1rem;
  bottom: -0.1rem;
  display: grid;
  place-items: center;
  width: 1.7rem;
  height: 1.7rem;
  border: 2px solid #fff;
  border-radius: 999px;
  background: var(--color-brand-dark);
  color: #fff;
  cursor: pointer;
}

.account-page__avatar-error {
  margin: 0.55rem 0 0;
  font-size: 0.78rem;
  color: var(--color-danger, #b91c1c);
}

.account-page__intro {
  min-width: 0;
}

.account-page__eyebrow {
  margin: 0 0 0.3rem;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--color-brand);
}

.account-page__name {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(1.4rem, 4.5vw, 2rem);
  font-weight: 750;
  letter-spacing: -0.035em;
  line-height: 1.15;
  color: var(--color-brand-dark);
  overflow-wrap: anywhere;
}

.account-page__handle {
  margin: 0.35rem 0 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.8rem;
  color: var(--color-ink-muted);
  overflow-wrap: anywhere;
}

.account-page__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.75rem;
}

.account-page__hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.account-page__hero-actions :deep(a),
.account-page__hero-actions :deep(button) {
  width: 100%;
}

@media (min-width: 480px) {
  .account-page__hero-actions :deep(a),
  .account-page__hero-actions :deep(button) {
    width: auto;
  }
}

.account-page__metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(7.5rem, 1fr));
  gap: 1px;
  margin-bottom: 1.15rem;
  border: 1px solid color-mix(in srgb, var(--color-brand-dark) 12%, transparent);
  background: color-mix(in srgb, var(--color-brand-dark) 12%, transparent);
  overflow: hidden;
}

@media (min-width: 720px) {
  .account-page__metrics {
    margin-bottom: 1.25rem;
  }
}

.account-page__metric {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.35rem;
  width: 100%;
  padding: 0.95rem 0.85rem;
  border: 0;
  background: #fff;
  color: inherit;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  transition: background 0.18s ease;
}

.account-page__metric:hover {
  background: #f7faff;
}

.account-page__metric-value {
  display: inline-flex;
  color: var(--color-brand);
}

.account-page__metric-label {
  font-size: 0.68rem;
  font-weight: 650;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-ink-muted);
}

.account-page__grid {
  display: grid;
  gap: 1rem;
}

@media (min-width: 960px) {
  .account-page__grid {
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
    gap: 1.15rem;
    align-items: start;
  }
}

.account-page__col {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 0;
}

.account-page__card {
  padding: 1.15rem 1rem 1.2rem;
  border: 1px solid color-mix(in srgb, var(--color-brand-dark) 12%, transparent);
  background: #fff;
  box-shadow: 0 12px 32px rgb(13 47 92 / 0.04);
}

@media (min-width: 640px) {
  .account-page__card {
    padding: 1.25rem 1.2rem 1.3rem;
  }
}

.account-page__card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.account-page__card-head--stack {
  flex-direction: column;
  align-items: stretch;
}

@media (min-width: 640px) {
  .account-page__card-head--stack {
    flex-direction: row;
    align-items: flex-start;
  }
}

.account-page__card-kicker {
  margin: 0 0 0.25rem;
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--color-brand-dark) 45%, transparent);
}

.account-page__card-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.05rem;
  font-weight: 650;
  letter-spacing: -0.02em;
  color: var(--color-brand-dark);
}

.account-page__card-icon {
  width: 1.15rem;
  height: 1.15rem;
  color: var(--color-brand);
  opacity: 0.85;
  flex-shrink: 0;
}

.account-page__muted {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.6;
  color: var(--color-ink-muted);
}

.account-page__dl {
  margin: 0;
  display: grid;
  gap: 0;
}

.account-page__dl-row {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.3rem;
  padding: 0.8rem 0;
  border-top: 1px solid color-mix(in srgb, var(--color-brand-dark) 8%, transparent);
}

@media (min-width: 480px) {
  .account-page__dl-row {
    grid-template-columns: minmax(6.5rem, 9rem) minmax(0, 1fr);
    gap: 0.75rem 1rem;
  }
}

.account-page__dl-row:first-child {
  border-top: 0;
  padding-top: 0.15rem;
}

.account-page__dl-row dt {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-ink-muted);
}

.account-page__dl-row dd {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 550;
  color: var(--color-brand-dark);
  overflow-wrap: anywhere;
}

.account-page__spaces {
  display: grid;
  gap: 0.85rem;
}

@media (min-width: 640px) {
  .account-page__spaces {
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
  }
}

.account-page__space {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  padding: 0.95rem;
  border: 1px solid color-mix(in srgb, var(--color-brand-dark) 10%, transparent);
  background: #fbfcfe;
}

.account-page__space.is-live {
  border-color: color-mix(in srgb, var(--color-brand) 35%, transparent);
  background: #f7faff;
}

.account-page__space.is-muted {
  opacity: 0.92;
}

.account-page__space-top {
  display: flex;
  align-items: flex-start;
  gap: 0.7rem;
}

.account-page__space-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.35rem;
  height: 2.35rem;
  flex-shrink: 0;
  background: color-mix(in srgb, var(--color-brand) 10%, white);
  color: var(--color-brand);
}

.account-page__space-icon.is-student {
  background: color-mix(in srgb, var(--color-brand-dark) 8%, white);
  color: var(--color-brand-dark);
}

.account-page__space-title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 650;
  color: var(--color-brand-dark);
}

.account-page__space-desc {
  margin: 0.2rem 0 0;
  font-size: 0.75rem;
  color: var(--color-ink-muted);
}

.account-page__space-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.account-page__space-actions :deep(a) {
  flex: 1 1 auto;
  min-width: 0;
}

.account-page__space-actions :deep(button) {
  width: 100%;
}

.account-page__link {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  padding: 0.35rem 0;
  text-decoration: none;
  color: inherit;
}

.account-page__link-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  flex-shrink: 0;
  background: color-mix(in srgb, var(--color-brand) 10%, white);
  color: var(--color-brand-dark);
}

.account-page__link-title {
  display: block;
  font-size: 0.9rem;
  font-weight: 650;
  color: var(--color-brand-dark);
}

.account-page__link-desc {
  display: block;
  margin-top: 0.15rem;
  font-size: 0.75rem;
  color: var(--color-ink-muted);
}

.account-page__icon-actions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.5rem;
}

.account-page__icon-action {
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
    border-color 0.15s ease,
    color 0.15s ease;
}

.account-page__icon-action:hover:not(:disabled) {
  background: #f7faff;
  border-color: color-mix(in srgb, var(--color-brand) 35%, transparent);
}

.account-page__icon-action:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.account-page__icon-action-glyph {
  display: grid;
  place-items: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-brand) 10%, white);
  color: var(--color-brand);
}

.account-page__icon-action--warn .account-page__icon-action-glyph {
  background: color-mix(in srgb, #d97706 12%, white);
  color: #b45309;
}

.account-page__icon-action--danger .account-page__icon-action-glyph {
  background: color-mix(in srgb, var(--color-danger, #b91c1c) 10%, white);
  color: var(--color-danger, #b91c1c);
}

.account-page__icon-action-label {
  font-size: 0.72rem;
  font-weight: 650;
  letter-spacing: -0.01em;
  text-align: center;
  line-height: 1.25;
}

.account-page__switch {
  align-self: flex-start;
}
</style>
