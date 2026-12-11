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
      <svg class="google-auth-btn__icon" viewBox="0 0 48 48" aria-hidden="true">
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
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
