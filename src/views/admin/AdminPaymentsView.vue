<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { isApiEnabled } from '@/config/features'
import {
  listPaymentDevises,
  listPaymentOffers,
} from '@/api/payment'
import type { Devise, OfferView } from '@/api/types'
import { extractApiError } from '@/api/client'
import DashboardPage from '@/components/layout/DashboardPage.vue'
import DashboardSection from '@/components/layout/DashboardSection.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppButton from '@/components/ui/AppButton.vue'
import { CreditCard, RefreshCw } from '@lucide/vue'

const router = useRouter()
const auth = useAuthStore()
const apiMode = computed(() => isApiEnabled())

const loading = ref(false)
const error = ref('')
const offers = ref<OfferView[]>([])
const devises = ref<Devise[]>([])

async function load() {
  if (!apiMode.value) return
  loading.value = true
  error.value = ''
  try {
    const [o, d] = await Promise.all([listPaymentOffers(), listPaymentDevises()])
    offers.value = o
    devises.value = d
  } catch (e) {
    error.value = extractApiError(e)
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  if (!auth.isCertified) {
    await router.replace('/account')
    return
  }
  await load()
})
</script>

<template>
  <DashboardPage>
    <div class="dashboard-stack">
      <DashboardSection spacing="loose" variant="intro">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p class="label-caps mb-2">Super admin</p>
            <h1 class="font-display text-3xl text-brand-dark tracking-tight flex items-center gap-2">
              <CreditCard class="w-8 h-8 text-accent" />
              Paiements
            </h1>
            <p class="mt-2 text-sm text-ink-muted max-w-2xl">
              Offres publiques et devises disponibles pour l’abonnement LawApp50.
            </p>
          </div>
          <AppButton
            v-if="apiMode"
            size="sm"
            variant="outline"
            :loading="loading"
            @click="load"
          >
            <RefreshCw class="w-4 h-4" />
            Actualiser
          </AppButton>
        </div>
      </DashboardSection>

      <p v-if="!apiMode" class="text-sm text-ink-muted">Mode API requis.</p>
      <p v-else-if="error" class="text-sm text-danger">{{ error }}</p>

      <template v-else>
        <DashboardSection>
          <AppCard class="p-6 space-y-4">
            <h2 class="font-semibold text-ink">Offres</h2>
            <p v-if="loading && !offers.length" class="text-sm text-ink-muted">Chargement…</p>
            <ul v-else-if="offers.length" class="divide-y divide-line border border-line">
              <li
                v-for="o in offers"
                :key="o.id ?? o.code ?? o.name"
                class="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <div>
                  <p class="font-medium text-ink">{{ o.name || o.code || `Offre #${o.id}` }}</p>
                  <p class="text-xs text-ink-muted">
                    {{ o.audience || '-' }}
                    <span v-if="o.durationMonths"> · {{ o.durationMonths }} mois</span>
                  </p>
                </div>
                <div class="flex items-center gap-2">
                  <span class="font-display text-lg text-ink">
                    {{ o.priceUsd != null ? `${o.priceUsd} USD` : '-' }}
                  </span>
                </div>
              </li>
            </ul>
            <p v-else class="text-sm text-ink-muted">Aucune offre.</p>
          </AppCard>
        </DashboardSection>

        <DashboardSection>
          <AppCard class="p-6 space-y-4">
            <h2 class="font-semibold text-ink">Devises</h2>
            <ul v-if="devises.length" class="divide-y divide-line border border-line">
              <li
                v-for="d in devises"
                :key="d.id ?? d.code"
                class="px-4 py-3 flex items-center justify-between text-sm"
              >
                <div>
                  <p class="font-medium text-ink">{{ d.name || d.code }}</p>
                  <p class="text-xs text-ink-muted">{{ d.code }}</p>
                </div>
                <span class="text-ink-muted">taux {{ d.tauxLocal ?? '-' }}</span>
              </li>
            </ul>
            <p v-else class="text-sm text-ink-muted">Aucune devise.</p>
          </AppCard>
        </DashboardSection>
      </template>
    </div>
  </DashboardPage>
</template>
