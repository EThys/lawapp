<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useEvaluationStore } from '@/stores/evaluations'
import { isApiEnabled } from '@/config/features'
import { appToast } from '@/utils/toast'
import { getInitials } from '@/utils/auth'
import { ROLE_LABELS } from '@/types/auth'
import { teacherPageTitle } from './nav'
import { adminPageTitle } from '@/packages/admin-shell/nav'
import { institutionPageTitle } from '@/packages/institution-shell/nav'
import { partnerPageTitle } from '@/packages/partner-shell/nav'
import RoleWorkspaceSwitcher from '@/components/account/RoleWorkspaceSwitcher.vue'
import {
  Menu,
  X,
  LogOut,
  PlusCircle,
  RefreshCw,
  UserCog,
  ChevronDown,
  AlertCircle,
  PenLine,
} from '@lucide/vue'

const props = withDefaults(
  defineProps<{
    mobileMenuOpen?: boolean
    variant?: 'teacher' | 'admin' | 'institution' | 'partner'
  }>(),
  { variant: 'teacher' },
)

const emit = defineEmits<{
  toggleMobile: []
}>()

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const evalStore = useEvaluationStore()

const refreshing = ref(false)
const menuOpen = ref(false)
const menuRef = ref<HTMLElement | null>(null)

const isAdmin = computed(() => props.variant === 'admin')
const isInstitution = computed(() => props.variant === 'institution')
const isPartner = computed(() => props.variant === 'partner')
const pageTitle = computed(() => {
  if (isAdmin.value) return adminPageTitle(route.path)
  if (isInstitution.value) return institutionPageTitle(route.path)
  if (isPartner.value) return partnerPageTitle(route.path)
  return teacherPageTitle(route.path)
})
const homePath = computed(() => {
  if (isAdmin.value) return '/admin'
  if (isInstitution.value) return '/institution'
  if (isPartner.value) return '/partner'
  return '/teacher'
})
const eyebrow = computed(() => {
  if (isAdmin.value) return 'LawApp50 · Administration'
  if (isInstitution.value) return 'LawApp50 · Établissement'
  if (isPartner.value) return 'LawApp50 · Partenaire'
  return 'LawApp50 · Enseignant'
})
const fullName = computed(() => {
  const u = auth.currentUser
  if (!u) {
    if (isAdmin.value) return 'Super admin'
    if (isInstitution.value) return 'Manager'
    if (isPartner.value) return 'Partenaire'
    return 'Enseignant'
  }
  return `${u.firstName} ${u.lastName}`.trim()
})
const initials = computed(() => {
  const u = auth.currentUser
  if (!u) return '?'
  return getInitials(u.firstName, u.lastName)
})
const roleLabel = computed(() => {
  if (isAdmin.value) return 'Administrateur'
  if (isPartner.value) return 'Partenaire'
  const role = auth.currentUser?.role
  return role ? (ROLE_LABELS[role] ?? 'Enseignant') : 'Enseignant'
})

const profileIncomplete = computed(() => {
  if (isAdmin.value || isPartner.value) return false
  const u = auth.currentUser
  if (!auth.hasTeacherQuality) return true
  if (isApiEnabled() && u && !u.hasTeacherProfile && !auth.teacherProfile?.teacherId) return true
  return false
})

async function refreshServer() {
  if (!isApiEnabled() || refreshing.value) return
  refreshing.value = true
  try {
    await evalStore.syncFromApi()
    appToast.success('Données synchronisées.')
  } catch (e) {
    appToast.apiError(e, 'Échec de la synchronisation.')
  } finally {
    refreshing.value = false
  }
}

function logout() {
  menuOpen.value = false
  auth.logout()
  void router.push('/login')
}

function onDocClick(e: MouseEvent) {
  if (menuRef.value && !menuRef.value.contains(e.target as Node)) {
    menuOpen.value = false
  }
}

onMounted(() => document.addEventListener('click', onDocClick))
onUnmounted(() => document.removeEventListener('click', onDocClick))
</script>

<template>
  <header class="shell-navbar">
    <div class="shell-navbar__left">
      <button
        id="shell-menu-toggle"
        type="button"
        class="shell-navbar__icon-btn shell-navbar__menu-btn"
        :class="{ 'shell-navbar__icon-btn--menu-open': mobileMenuOpen }"
        aria-controls="shell-drawer"
        :aria-expanded="mobileMenuOpen ? 'true' : 'false'"
        :aria-label="mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'"
        @click="emit('toggleMobile')"
      >
        <X v-if="mobileMenuOpen" class="w-5 h-5" />
        <Menu v-else class="w-5 h-5" />
      </button>

      <RouterLink
        :to="homePath"
        class="shell-navbar__logo-link"
        aria-label="LawApp50"
      >
        <img src="/logo.png" alt="" class="shell-navbar__logo" width="584" height="640" />
      </RouterLink>

      <div class="shell-navbar__titles min-w-0">
        <p class="shell-navbar__eyebrow">{{ eyebrow }}</p>
        <h1 class="shell-navbar__title truncate">{{ pageTitle }}</h1>
      </div>
    </div>

    <div class="shell-navbar__right">
      <RoleWorkspaceSwitcher
        v-if="!isAdmin && !isPartner && auth.showWorkspaceSwitcher"
        variant="icons"
        class="hidden sm:flex"
      />

      <div class="shell-navbar__actions">
        <button
          v-if="isApiEnabled() && !isPartner"
          type="button"
          class="shell-navbar__action"
          :disabled="refreshing || evalStore.apiLoading"
          title="Actualiser les données"
          aria-label="Synchroniser les données"
          @click="refreshServer"
        >
          <RefreshCw
            class="w-4 h-4"
            :class="{ 'shell-navbar__spin': refreshing || evalStore.apiLoading }"
          />
          <span class="hidden sm:inline">Sync</span>
        </button>

        <RouterLink
          v-if="isPartner"
          to="/documents/create"
          class="shell-navbar__action shell-navbar__action--accent"
          title="Publier un document"
        >
          <PenLine class="w-4 h-4" />
          <span class="hidden sm:inline">Publier</span>
        </RouterLink>
        <RouterLink
          v-else-if="!isAdmin"
          to="/teacher/create"
          class="shell-navbar__action shell-navbar__action--accent"
          title="Publier une évaluation"
        >
          <PlusCircle class="w-4 h-4" />
          <span class="hidden sm:inline">Publier</span>
        </RouterLink>
      </div>

      <div ref="menuRef" class="relative">
        <button
          type="button"
          class="shell-navbar__user-btn"
          :aria-expanded="menuOpen"
          aria-haspopup="menu"
          @click="menuOpen = !menuOpen"
        >
          <span class="shell-navbar__avatar" :class="{ 'shell-navbar__avatar--alert': profileIncomplete }">
            {{ initials }}
          </span>
          <span class="shell-navbar__user-meta hidden md:flex">
            <span class="shell-navbar__user-name truncate">{{ fullName }}</span>
            <span class="shell-navbar__user-role">{{ roleLabel }}</span>
          </span>
          <ChevronDown
            class="w-4 h-4 text-ink-muted hidden sm:block transition-transform duration-150"
            :class="{ 'rotate-180': menuOpen }"
          />
        </button>

        <Transition name="shell-dropdown">
          <div v-if="menuOpen" class="shell-navbar__dropdown" role="menu">
            <RouterLink
              :to="isAdmin || isPartner ? '/account' : '/teacher/profile'"
              class="shell-navbar__dropdown-item"
              :class="{ 'shell-navbar__dropdown-item--highlight': profileIncomplete && !isAdmin && !isPartner }"
              role="menuitem"
              @click="menuOpen = false"
            >
              <AlertCircle v-if="profileIncomplete && !isAdmin && !isPartner" class="w-4 h-4" />
              <UserCog v-else class="w-4 h-4" />
              {{
                isAdmin || isPartner
                  ? 'Compte'
                  : profileIncomplete
                    ? 'Compléter mon profil'
                    : 'Mon profil'
              }}
            </RouterLink>
            <RouterLink
              v-if="!isAdmin && !isPartner"
              to="/account"
              class="shell-navbar__dropdown-item"
              role="menuitem"
              @click="menuOpen = false"
            >
              <UserCog class="w-4 h-4" />
              Compte et espaces
            </RouterLink>
            <button
              type="button"
              class="shell-navbar__dropdown-item shell-navbar__dropdown-item--danger"
              role="menuitem"
              @click="logout"
            >
              <LogOut class="w-4 h-4" />
              Déconnexion
            </button>
          </div>
        </Transition>
      </div>
    </div>
  </header>
</template>

<style src="@/packages/shell/shell-navbar.css"></style>
