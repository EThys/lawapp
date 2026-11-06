<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore, postAuthHome } from '@/stores/auth'
import {
  markGoogleOAuthPending,
  requestGoogleAuthLink,
  stashGoogleOAuthReturn,
  consumeGoogleOAuthReturn,
} from '@/utils/googleOAuth'
import { readPendingRegistrationRole } from '@/utils/verificationSession'
import { isApiEnabled } from '@/config/features'

withDefaults(
  defineProps<{
    label?: string
  }>(),
  {
    label: 'Continuer avec Google',
  },
)

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const starting = ref(false)
const error = ref('')

async function startGoogle() {
  if (!isApiEnabled() || starting.value) return
  starting.value = true
  error.value = ''

  stashGoogleOAuthReturn({
    redirect: typeof route.query.redirect === 'string' ? route.query.redirect : null,
    role: typeof route.query.role === 'string' ? route.query.role : null,
  })
  markGoogleOAuthPending()

  try {
    // 1) Le backend donne le lien Google (Location / en-têtes)
    const { googleUrl, tokens } = await requestGoogleAuthLink()

    // Déjà authentifié côté backend : token dans les en-têtes
    if (tokens) {
      const result = await auth.loginWithOAuthTokens(tokens.accessToken, tokens.refreshToken)
      if (!result.ok) {
        error.value = result.error
        starting.value = false
        return
      }
      const stored = consumeGoogleOAuthReturn()
      const u = auth.currentUser
      await router.replace(
        postAuthHome(result.role, {
          redirect: result.needsProfile ? null : stored.redirect,
          hasTeacherProfile: u?.hasTeacherProfile,
          hasStudentProfile: u?.hasStudentProfile,
          email: u?.email,
          pendingRegistrationRole: readPendingRegistrationRole(u?.email),
        }),
      )
      return
    }

    // 2) Suivre le lien → Google → backend pose le token en en-têtes puis redirige vers l’accueil
    if (googleUrl) {
      window.location.assign(googleUrl)
      return
    }

    error.value = 'Lien Google indisponible. Réessayez.'
    starting.value = false
  } catch {
    error.value = 'Impossible de démarrer la connexion Google.'
    starting.value = false
  }
}
</script>

<template>
  <div v-if="isApiEnabled()" class="w-full space-y-2">
    <button
      type="button"
      class="google-auth-btn"
      :disabled="starting"
      :aria-busy="starting"
      @click="startGoogle"
    >
      <svg class="google-auth-btn__icon" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#EA4335"
          d="M12 10.2v3.9h5.5c-.2 1.3-.9 2.4-1.9 3.1l3.1 2.4c1.8-1.7 2.9-4.1 2.9-7 0-.7-.1-1.3-.2-1.9H12z"
        />
        <path
          fill="#34A853"
          d="M5.3 14.3 4.4 15l-2.7 2.1C3.5 20.5 7.4 23 12 23c3 0 5.5-1 7.3-2.7l-3.1-2.4c-.9.6-2 .9-3.3.9-2.5 0-4.7-1.7-5.5-4z"
        />
        <path
          fill="#4A90E2"
          d="M3 7.1C2.4 8.3 2 9.6 2 11s.4 2.7 1 3.9c0 .1 3.3-2.6 3.3-2.6-.2-.6-.3-1.2-.3-1.9s.1-1.3.3-1.9L3 7.1z"
        />
        <path
          fill="#FBBC05"
          d="M12 4.6c1.6 0 3.1.6 4.2 1.6l3.1-3.1C17.5 1.2 15 0 12 0 7.4 0 3.5 2.5 1.7 6.2L5.3 9c.8-2.3 3-4.4 6.7-4.4z"
        />
      </svg>
      <span>{{ starting ? 'Redirection…' : label }}</span>
    </button>
    <p v-if="error" class="text-xs text-danger text-center">{{ error }}</p>
  </div>
</template>

<style scoped>
.google-auth-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  width: 100%;
  min-height: 2.75rem;
  padding: 0.65rem 1rem;
  border: 1px solid var(--color-line-strong, #d4d4d8);
  border-radius: 0.35rem;
  background: white;
  color: var(--color-ink, #171717);
  font-size: 0.875rem;
  font-weight: 600;
  letter-spacing: 0.01em;
  cursor: pointer;
  transition:
    background 0.15s ease,
    border-color 0.15s ease,
    opacity 0.15s ease;
}

.google-auth-btn:hover:not(:disabled) {
  background: #fafafa;
  border-color: #a1a1aa;
}

.google-auth-btn:disabled {
  opacity: 0.65;
  cursor: wait;
}

.google-auth-btn__icon {
  width: 1.15rem;
  height: 1.15rem;
  flex-shrink: 0;
}
</style>
