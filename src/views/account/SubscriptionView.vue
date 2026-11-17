<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import {
  formatPaymentDate,
  paymentStatusLabel,
  useSubscriptionStore,
} from '@/stores/subscription'
import { interpretPaymentStatus } from '@/api/payment'
import { isApiEnabled } from '@/config/features'
import { useServerShimmer } from '@/composables/useServerShimmer'
import DashboardPage from '@/components/layout/DashboardPage.vue'
import DashboardSection from '@/components/layout/DashboardSection.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  RefreshCw,
  Sparkles,
} from '@lucide/vue'

const PAGE_SIZE = 5

const auth = useAuthStore()
const sub = useSubscriptionStore()
const {
  loading,
  error,
  premium,
  activeSubscriptions,
  subscriptions,
  history,
  lastPayment,
  status,
} = storeToRefs(sub)

const apiMode = computed(() => isApiEnabled())
const { showShimmer } = useServerShimmer(loading)
const page = ref(1)

const displaySubs = computed(() =>
  subscriptions.value.length ? subscriptions.value : activeSubscriptions.value,
)

const isActive = computed(() => premium.value || activeSubscriptions.value.length > 0)

const pageCount = computed(() => Math.max(1, Math.ceil(history.value.length / PAGE_SIZE)))

const pagedHistory = computed(() => {
  const start = (page.value - 1) * PAGE_SIZE
  return history.value.slice(start, start + PAGE_SIZE)
})

const pageLabel = computed(() => {
  if (!history.value.length) return '0 paiement'
  const start = (page.value - 1) * PAGE_SIZE + 1
  const end = Math.min(page.value * PAGE_SIZE, history.value.length)
  return `${start}-${end} sur ${history.value.length}`
})

const showInitialShimmer = computed(
  () => showShimmer.value && !history.value.length && !status.value,
)

watch(history, () => {
  if (page.value > pageCount.value) page.value = pageCount.value
})

function audienceLabel(audience?: string) {
  const a = (audience || '').toUpperCase()
  if (a === 'TEACHER') return 'Enseignant'
  if (a === 'STUDENT') return 'Étudiant'
  return audience || '-'
}

function statusBadgeVariant(raw?: string | null): 'success' | 'danger' | 'warning' | 'muted' {
  const o = interpretPaymentStatus(raw)
  if (o === 'success') return 'success'
  if (o === 'failed') return 'danger'
  if (o === 'pending') return 'warning'
  return 'muted'
}

function goPage(next: number) {
  page.value = Math.min(pageCount.value, Math.max(1, next))
}

onMounted(() => {
  if (apiMode.value) void sub.refresh()
})
</script>

<template>
  <DashboardPage>
    <div class="sub-page">
      <DashboardSection spacing="loose" variant="intro">
        <div class="sub-page__head">
          <div>
            <p class="label-caps mb-2">Compte</p>
            <h1 class="font-display text-3xl text-brand-dark tracking-tight">Abonnement</h1>
            <p class="mt-2 text-sm text-ink-muted max-w-xl">
              Statut premium, offres en cours et historique de vos paiements LawApp.
            </p>
          </div>
          <div v-if="apiMode" class="sub-page__actions">
            <AppButton size="sm" variant="outline" :disabled="loading" @click="sub.refresh()">
              <RefreshCw class="w-4 h-4" :class="{ 'animate-spin': loading && !showInitialShimmer }" />
              Actualiser
            </AppButton>
            <RouterLink to="/#tarifs">
              <AppButton size="sm">
                <Sparkles class="w-4 h-4" />
                Voir les tarifs
              </AppButton>
            </RouterLink>
          </div>
        </div>
      </DashboardSection>

      <div v-if="!apiMode" class="sub-banner">
        <AlertCircle class="w-4 h-4 shrink-0" />
        Abonnement disponible uniquement en mode API.
      </div>

      <template v-else>
        <p v-if="error" class="sub-error" role="alert">
          <AlertCircle class="w-4 h-4 shrink-0" />
          {{ error }}
        </p>

        <!-- Shimmer -->
        <div v-if="showInitialShimmer" class="sub-shimmer" aria-busy="true" aria-label="Chargement">
          <div class="sub-hero sub-hero--shimmer">
            <AppSkeleton width="3rem" height="3rem" rounded="md" class="sub-shimmer-on-dark" />
            <div class="flex-1 space-y-2">
              <AppSkeleton width="10rem" height="1.1rem" class="sub-shimmer-on-dark" />
              <AppSkeleton width="16rem" height="0.75rem" class="sub-shimmer-on-dark" />
            </div>
            <AppSkeleton width="4rem" height="1.4rem" rounded="full" class="sub-shimmer-on-dark" />
          </div>
          <div class="sub-card space-y-3">
            <AppSkeleton width="8rem" height="0.85rem" />
            <div v-for="i in 3" :key="i" class="sub-row-shimmer">
              <div class="flex-1 space-y-2">
                <AppSkeleton :width="`${55 + i * 8}%`" height="0.9rem" />
                <AppSkeleton width="45%" height="0.7rem" />
              </div>
              <AppSkeleton width="4rem" height="1.35rem" rounded="full" />
            </div>
          </div>
          <div class="sub-card space-y-3">
            <AppSkeleton width="11rem" height="0.85rem" />
            <div v-for="i in 5" :key="`h-${i}`" class="sub-row-shimmer">
              <div class="flex-1 space-y-2">
                <AppSkeleton :width="`${48 + i * 6}%`" height="0.9rem" />
                <AppSkeleton width="55%" height="0.7rem" />
              </div>
              <div class="space-y-2 flex flex-col items-end">
                <AppSkeleton width="3.5rem" height="0.9rem" />
                <AppSkeleton width="4rem" height="1.25rem" rounded="full" />
              </div>
            </div>
          </div>
        </div>

        <template v-else>
          <!-- Hero statut -->
          <section class="sub-hero" :class="{ 'sub-hero--active': isActive }">
            <div class="sub-hero__icon" aria-hidden="true">
              <Check v-if="isActive" class="w-5 h-5" />
              <CreditCard v-else class="w-5 h-5" />
            </div>
            <div class="min-w-0 flex-1">
              <p class="sub-hero__title">
                {{ isActive ? 'Abonnement actif' : 'Aucun abonnement actif' }}
              </p>
              <p class="sub-hero__hint">
                {{
                  premium
                    ? 'Accès premium LawApp activé.'
                    : activeSubscriptions.length
                      ? `${activeSubscriptions.length} offre(s) en cours.`
                      : 'Souscrivez depuis la page Tarifs pour débloquer les fonctionnalités.'
                }}
              </p>
            </div>
            <AppBadge :variant="isActive ? 'success' : 'muted'">
              {{ isActive ? 'Actif' : 'Inactif' }}
            </AppBadge>
          </section>

          <!-- Offres -->
          <section v-if="displaySubs.length" class="sub-card">
            <header class="sub-card__head">
              <h2>Vos offres</h2>
            </header>
            <ul class="sub-offers">
              <li v-for="(s, i) in displaySubs" :key="s.id ?? i" class="sub-offer">
                <div class="min-w-0">
                  <p class="sub-offer__name">
                    {{ s.offer?.name || s.offer?.code || 'Offre LawApp' }}
                  </p>
                  <p class="sub-offer__meta">
                    {{ audienceLabel(s.audience || s.offer?.audience) }}
                    <template v-if="s.startsAt"> · du {{ formatPaymentDate(s.startsAt) }}</template>
                    <template v-if="s.endsAt"> au {{ formatPaymentDate(s.endsAt) }}</template>
                  </p>
                </div>
                <AppBadge
                  :variant="
                    s.active || interpretPaymentStatus(s.status) === 'success' ? 'success' : 'muted'
                  "
                >
                  {{ s.active ? 'Actif' : s.status || '-' }}
                </AppBadge>
              </li>
            </ul>
          </section>

          <!-- Dernier paiement -->
          <section v-if="lastPayment" class="sub-card sub-card--compact">
            <header class="sub-card__head">
              <h2>Dernier paiement</h2>
            </header>
            <div class="sub-last">
              <div>
                <p class="sub-last__amount">
                  {{ lastPayment.amount || '-' }}
                  <small>{{ lastPayment.devise || '' }}</small>
                </p>
                <p v-if="lastPayment.reference" class="sub-last__ref">{{ lastPayment.reference }}</p>
              </div>
              <AppBadge :variant="statusBadgeVariant(lastPayment.status)">
                {{ paymentStatusLabel(lastPayment.status) }}
              </AppBadge>
            </div>
          </section>

          <!-- Historique + pagination -->
          <section class="sub-card">
            <header class="sub-card__head">
              <h2>Historique des paiements</h2>
              <span class="sub-card__count">{{ pageLabel }}</span>
            </header>

            <div v-if="!history.length" class="sub-empty">
              Aucun paiement enregistré pour le moment.
            </div>

            <template v-else>
              <ul class="sub-history">
                <li
                  v-for="(p, i) in pagedHistory"
                  :key="p.id ?? `${p.reference}-${i}`"
                  class="sub-history__row"
                >
                  <div class="min-w-0">
                    <p class="sub-history__title">
                      {{
                        p.description ||
                        p.purpose ||
                        (p.offerId ? `Offre #${p.offerId}` : 'Paiement')
                      }}
                    </p>
                    <p class="sub-history__meta">
                      {{ formatPaymentDate(p.dateUpdated || p.dateCreated) }}
                      <template v-if="p.typePayment"> · {{ p.typePayment }}</template>
                      <template v-if="p.reference"> · {{ p.reference }}</template>
                    </p>
                  </div>
                  <div class="sub-history__right">
                    <span class="sub-history__amount">
                      {{ p.amount || '-' }}
                      <small v-if="p.devise">{{ p.devise }}</small>
                    </span>
                    <AppBadge :variant="statusBadgeVariant(p.status)">
                      {{ paymentStatusLabel(p.status) }}
                    </AppBadge>
                  </div>
                </li>
              </ul>

              <nav
                v-if="pageCount > 1"
                class="sub-pager"
                aria-label="Pagination de l’historique"
              >
                <button
                  type="button"
                  class="sub-pager__btn"
                  :disabled="page <= 1"
                  aria-label="Page précédente"
                  @click="goPage(page - 1)"
                >
                  <ChevronLeft class="w-4 h-4" />
                </button>
                <div class="sub-pager__pages">
                  <button
                    v-for="n in pageCount"
                    :key="n"
                    type="button"
                    class="sub-pager__page"
                    :class="{ 'is-on': n === page }"
                    :aria-current="n === page ? 'page' : undefined"
                    @click="goPage(n)"
                  >
                    {{ n }}
                  </button>
                </div>
                <button
                  type="button"
                  class="sub-pager__btn"
                  :disabled="page >= pageCount"
                  aria-label="Page suivante"
                  @click="goPage(page + 1)"
                >
                  <ChevronRight class="w-4 h-4" />
                </button>
              </nav>
            </template>
          </section>
        </template>
      </template>
    </div>
  </DashboardPage>
</template>

<style scoped>
.sub-page {
  width: min(52rem, 100%);
  margin-inline: auto;
}

.sub-page__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.sub-page__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.sub-banner,
.sub-error,
.sub-empty {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  padding: 0.9rem 1rem;
  border-radius: 0.65rem;
  font-size: 0.875rem;
  line-height: 1.45;
}

.sub-banner {
  margin-bottom: 1rem;
  background: #f8fafc;
  border: 1px solid var(--color-line);
  color: var(--color-ink-muted);
}

.sub-error {
  margin-bottom: 1rem;
  background: #fef2f2;
  border: 1px solid color-mix(in srgb, #b91c1c 22%, transparent);
  color: #b91c1c;
}

.sub-empty {
  justify-content: center;
  color: var(--color-ink-muted);
  border: 1px dashed var(--color-line);
  background: #fafbfc;
}

.sub-shimmer {
  display: grid;
  gap: 1rem;
}

.sub-row-shimmer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.85rem 0;
  border-top: 1px solid var(--color-line);
}

.sub-row-shimmer:first-of-type {
  border-top: 0;
  padding-top: 0;
}

.sub-hero {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1rem;
  padding: 1.25rem 1.35rem;
  border-radius: 1rem;
  background: linear-gradient(145deg, #0d47a1, #1565c0 55%, #1e88e5);
  color: white;
  box-shadow: 0 18px 40px rgb(13 71 161 / 0.22);
}

.sub-hero--active {
  background: linear-gradient(145deg, #0b3d91, #127a5a 70%);
}

.sub-hero--shimmer {
  min-height: 5.5rem;
}

.sub-hero__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 3rem;
  height: 3rem;
  border-radius: 0.75rem;
  background: rgb(255 255 255 / 0.16);
  flex-shrink: 0;
}

.sub-hero__title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
}

.sub-hero__hint {
  margin: 0.25rem 0 0;
  font-size: 0.82rem;
  opacity: 0.88;
  line-height: 1.4;
}

.sub-hero :deep(.app-badge),
.sub-hero :deep([class*='badge']) {
  background: rgb(255 255 255 / 0.18);
  color: white;
  border-color: transparent;
}

.sub-card {
  margin-bottom: 1rem;
  padding: 1.15rem 1.2rem;
  border-radius: 1rem;
  background: white;
  border: 1px solid var(--color-line);
  box-shadow: 0 1px 0 rgb(15 23 42 / 0.03);
}

.sub-card--compact {
  padding-bottom: 1rem;
}

.sub-card__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.85rem;
}

.sub-card__head h2 {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--color-ink);
}

.sub-card__count {
  font-size: 0.75rem;
  color: var(--color-ink-muted);
}

.sub-offers,
.sub-history {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 0.55rem;
}

.sub-offer,
.sub-history__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  padding: 0.85rem 0.95rem;
  border-radius: 0.7rem;
  background: #f8fafc;
  border: 1px solid color-mix(in srgb, var(--color-line) 80%, transparent);
}

.sub-offer__name,
.sub-history__title {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 650;
  color: var(--color-ink);
}

.sub-offer__meta,
.sub-history__meta {
  margin: 0.2rem 0 0;
  font-size: 0.75rem;
  color: var(--color-ink-muted);
}

.sub-last {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
}

.sub-last__amount {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--color-brand-dark);
}

.sub-last__amount small {
  margin-left: 0.25rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-ink-muted);
}

.sub-last__ref {
  margin: 0.25rem 0 0;
  font-size: 0.75rem;
  color: var(--color-ink-faint);
}

.sub-history__right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.35rem;
  flex-shrink: 0;
}

.sub-history__amount {
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--color-brand-dark);
}

.sub-history__amount small {
  margin-left: 0.2rem;
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--color-ink-muted);
}

.sub-pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  margin-top: 1rem;
  padding-top: 0.85rem;
  border-top: 1px solid var(--color-line);
}

.sub-pager__btn,
.sub-pager__page {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 2.15rem;
  height: 2.15rem;
  padding: 0 0.45rem;
  border: 1px solid var(--color-line);
  border-radius: 0.5rem;
  background: white;
  color: var(--color-ink);
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.sub-pager__btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.sub-pager__page.is-on {
  background: var(--color-brand-dark);
  border-color: var(--color-brand-dark);
  color: white;
}

.sub-pager__pages {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  justify-content: center;
}

.sub-hero--shimmer :deep(.skeleton-block),
.sub-shimmer-on-dark.skeleton-block {
  background: linear-gradient(
    90deg,
    rgb(255 255 255 / 0.12) 0%,
    rgb(255 255 255 / 0.28) 50%,
    rgb(255 255 255 / 0.12) 100%
  );
  background-size: 200% 100%;
}

@media (max-width: 560px) {
  .sub-offer,
  .sub-history__row,
  .sub-last {
    flex-direction: column;
    align-items: flex-start;
  }

  .sub-history__right {
    width: 100%;
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
  }
}
</style>
