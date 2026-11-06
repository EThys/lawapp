<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import AuthLayout from '@/components/layout/AuthLayout.vue'
import { useGoogleOAuthReturn } from '@/composables/useGoogleOAuthReturn'
import { markGoogleOAuthPending } from '@/utils/googleOAuth'
import { AlertCircle } from '@lucide/vue'

const router = useRouter()
const { completeGoogleOAuthIfPending } = useGoogleOAuthReturn()
const error = ref('')
const status = ref('Finalisation de la connexion Google…')

onMounted(async () => {
  // Ancienne URL de callback : même traitement que l’accueil (token en en-têtes → home).
  markGoogleOAuthPending()
  const handled = await completeGoogleOAuthIfPending()
  if (handled) return
  // Sans token lisible ici, le backend redirige normalement vers `/`.
  status.value = ''
  error.value =
    'Connexion Google non finalisée. Si le problème continue, réessayez depuis la page de connexion.'
  window.setTimeout(() => {
    void router.replace('/')
  }, 1600)
})
</script>

<template>
  <AuthLayout>
    <div class="mb-8">
      <p class="label-caps mb-3">Google</p>
      <h1 class="font-display text-3xl text-ink tracking-tight">Connexion</h1>
    </div>

    <p v-if="status" class="text-sm text-ink-muted">{{ status }}</p>

    <div
      v-if="error"
      class="flex items-start gap-2.5 p-4 bg-danger-bg border border-danger/20 text-sm text-danger"
    >
      <AlertCircle class="w-4 h-4 flex-shrink-0 mt-0.5" />
      <div class="space-y-3">
        <p>{{ error }}</p>
        <RouterLink
          to="/login"
          class="text-accent font-medium underline underline-offset-4 decoration-accent/30"
        >
          Retour à la connexion
        </RouterLink>
      </div>
    </div>
  </AuthLayout>
</template>
