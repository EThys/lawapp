<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { listPaymentOffers } from '@/api/payment'
import type { OfferView } from '@/api/types'
import { isApiEnabled } from '@/config/features'
import { useAuthStore } from '@/stores/auth'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import {
  Check,
  Star,
  X,
} from '@lucide/vue'

type AudienceTab = 'TEACHER' | 'STUDENT'
type BillingPeriod = 'monthly' | 'annual'

interface FeatureRow {
  label: string
  value: string | boolean
}

const auth = useAuthStore()
const router = useRouter()

const offers = ref<OfferView[]>([])
const loading = ref(true)
const error = ref('')
const audience = ref<AudienceTab>(
  auth.isStudent && !auth.isTeacher ? 'STUDENT' : 'TEACHER',
)
const billing = ref<BillingPeriod>('monthly')
const audienceSwapName = ref('pricing-swap-right')

const tabs: { id: AudienceTab; label: string }[] = [
  { id: 'TEACHER', label: 'Enseignant' },
  { id: 'STUDENT', label: 'Étudiant' },
]

function setAudience(next: AudienceTab) {
  if (next === audience.value) return
  audienceSwapName.value =
    next === 'STUDENT' ? 'pricing-swap-left' : 'pricing-swap-right'
  audience.value = next
}

const audienceOffers = computed(() =>
  offers.value.filter((o) => (o.audience || '').toUpperCase() === audience.value),
)

const hasAnnualOffers = computed(() =>
  audienceOffers.value.some((o) => (o.durationMonths ?? 0) >= 9),
)

const hasMonthlyOffers = computed(() =>
  audienceOffers.value.some((o) => (o.durationMonths ?? 0) > 0 && (o.durationMonths ?? 0) < 9),
)

const visibleOffers = computed(() => {
  const list = audienceOffers.value
  if (!list.length) return []

  const monthly = list.filter((o) => (o.durationMonths ?? 0) > 0 && (o.durationMonths ?? 0) < 9)
  const annual = list.filter((o) => (o.durationMonths ?? 0) >= 9)

  if (billing.value === 'annual' && annual.length) return sortOffers(annual)
  if (billing.value === 'monthly' && monthly.length) return sortOffers(monthly)
  return sortOffers(list)
})

function sortOffers(list: OfferView[]) {
  return [...list].sort((a, b) => (a.priceUsd ?? 0) - (b.priceUsd ?? 0))
}

function durationLabel(months?: number) {
  if (months == null || !Number.isFinite(months)) return ''
  if (months === 1) return '/ mois'
  if (months === 3) return '/ trimestre'
  if (months === 6) return '/ semestre'
  if (months === 9) return '/ année acad.'
  if (months === 12) return '/ an'
  return `/ ${months} mois`
}

function formatPrice(usd?: number) {
  if (usd == null || !Number.isFinite(usd)) return '-'
  return String(usd)
}

function planBlurb(offer: OfferView, _index: number, _total: number) {
  if (offer.description?.trim()) return offer.description.trim()
  if (audience.value === 'TEACHER') {
    return 'Accès complet : créer, diffuser et suivre vos épreuves. Seule la durée (donc le tarif) change.'
  }
  return "Accès complet : sessions, fil d'actualité et quiz inclus. Seule la durée (donc le tarif) change."
}

function isFeatured(offer: OfferView, list: OfferView[]) {
  if (list.length < 2) return false
  const mid = list[Math.floor((list.length - 1) / 2)]
  return mid?.id === offer.id
}

/** Tous les packs donnent le même accès ; seule la durée / le prix diffère. */
function featureRows(_offer: OfferView, _index: number, _list: OfferView[]): FeatureRow[] {
  if (audience.value === 'TEACHER') {
    return [
      { label: 'Évaluations actives', value: 'Illimité' },
      { label: 'Diffusion par code', value: true },
      { label: 'Suivi & correction', value: true },
      { label: 'Analytics détaillés', value: true },
      { label: 'Exports des résultats', value: true },
    ]
  }
  return [
    { label: 'Sessions accessibles', value: 'Illimité' },
    { label: 'Historique des passages', value: true },
    { label: 'Résultats détaillés', value: true },
    { label: "Fil d'actualité & quiz", value: true },
    { label: 'Rappels & calendrier', value: true },
  ]
}

async function loadOffers() {
  loading.value = true
  error.value = ''
  if (!isApiEnabled()) {
    error.value = 'Tarifs indisponibles hors mode API.'
    loading.value = false
    return
  }
  try {
    const offerList = await listPaymentOffers()
    offers.value = offerList
    if (!offerList.length) error.value = 'Aucune offre d’abonnement pour le moment.'
    syncBillingDefault()
  } catch {
    error.value = 'Impossible de charger les tarifs. Réessayez plus tard.'
    offers.value = []
  } finally {
    loading.value = false
  }
}

function syncBillingDefault() {
  if (billing.value === 'annual' && !hasAnnualOffers.value && hasMonthlyOffers.value) {
    billing.value = 'monthly'
  } else if (billing.value === 'monthly' && !hasMonthlyOffers.value && hasAnnualOffers.value) {
    billing.value = 'annual'
  }
}

/** Ouvre la page paiement (attente du push Mobile Money). */
function openCheckout(offer: OfferView) {
  if (!auth.isAuthenticated) {
    try {
      sessionStorage.setItem('lawapp_pending_offer', String(offer.id))
    } catch {
      /* private mode */
    }
    void router.push({
      path: '/login',
      query: {
        redirect: `/paiement?offer=${offer.id}`,
        message: 'Connectez-vous pour finaliser votre abonnement.',
      },
    })
    return
  }
  void router.push({ path: '/paiement', query: { offer: String(offer.id) } })
}

watch(audience, () => {
  syncBillingDefault()
})

onMounted(async () => {
  await loadOffers()
  if (!auth.isAuthenticated) return
  // Ancien deep-link `/?offer=` → page paiement
  const fromQuery = Number(new URLSearchParams(window.location.search).get('offer'))
  let fromStore: number | null = null
  try {
    const raw = sessionStorage.getItem('lawapp_pending_offer')
    if (raw) {
      fromStore = Number(raw)
      sessionStorage.removeItem('lawapp_pending_offer')
    }
  } catch {
    /* private mode */
  }
  const pendingId = Number.isFinite(fromQuery) ? fromQuery : fromStore
  if (pendingId == null || !Number.isFinite(pendingId)) return
  const found = offers.value.find((o) => o.id === pendingId)
  if (found) openCheckout(found)
})
</script>

<template>
  <section class="home-pricing" aria-labelledby="home-pricing-title">
    <div class="home-pricing__shell">
      <header v-reveal class="home-pricing__head">
        <p class="home-pricing__kicker">Offres d’abonnement</p>
        <div class="home-pricing__head-row">
          <h2 id="home-pricing-title" class="home-pricing__title">
            Un abonnement clair,<br />pensé pour durer
          </h2>
          <p class="home-pricing__lead">
            Choisissez votre profil, comparez les plans, puis payez en toute confiance :
            Mobile Money ou carte bancaire.
          </p>
        </div>
      </header>

      <div v-reveal="{ delay: 40 }" class="home-pricing__controls">
        <div
          class="home-pricing__audience"
          role="tablist"
          aria-label="Audience"
        >
          <span
            class="home-pricing__audience-glider"
            :class="{ 'is-student': audience === 'STUDENT' }"
            aria-hidden="true"
          />
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            role="tab"
            class="home-pricing__audience-btn"
            :class="{ 'home-pricing__audience-btn--on': audience === tab.id }"
            :aria-selected="audience === tab.id"
            @click="setAudience(tab.id)"
          >
            {{ tab.label }}
          </button>
        </div>

        <div
          v-if="hasMonthlyOffers || hasAnnualOffers"
          class="home-pricing__billing"
          role="group"
          aria-label="Période de facturation"
        >
          <span class="home-pricing__billing-label">Facturation</span>
          <button
            type="button"
            class="home-pricing__billing-opt"
            :class="{ 'home-pricing__billing-opt--on': billing === 'monthly' }"
            :disabled="!hasMonthlyOffers"
            @click="billing = 'monthly'"
          >
            Mensuelle
          </button>
          <button
            type="button"
            class="home-pricing__billing-opt"
            :class="{ 'home-pricing__billing-opt--on': billing === 'annual' }"
            :disabled="!hasAnnualOffers"
            @click="billing = 'annual'"
          >
            Annuelle
            <span v-if="hasAnnualOffers" class="home-pricing__billing-tag">Avantage</span>
          </button>
        </div>
      </div>

      <div class="home-pricing__stage">
        <div
          v-if="loading"
          class="home-pricing__board home-pricing__board--shimmer"
          style="--plan-cols: 3"
          aria-busy="true"
          aria-label="Chargement des offres"
        >
          <article
            v-for="i in 3"
            :key="i"
            class="home-pricing__plan home-pricing__plan--shimmer"
            :class="{ 'home-pricing__plan--featured': i === 2 }"
          >
            <div class="space-y-3">
              <AppSkeleton width="7rem" height="0.85rem" />
              <AppSkeleton width="5.5rem" height="2.2rem" />
              <AppSkeleton width="90%" height="0.65rem" />
            </div>
            <AppSkeleton height="2.6rem" />
            <div class="space-y-3">
              <div v-for="f in 5" :key="f" class="flex items-center justify-between gap-3">
                <AppSkeleton width="55%" height="0.65rem" />
                <AppSkeleton width="1rem" height="1rem" />
              </div>
            </div>
          </article>
        </div>

        <p v-else-if="error" class="home-pricing__state home-pricing__state--error">
          {{ error }}
        </p>

        <Transition v-else :name="audienceSwapName" mode="out-in">
          <div
            :key="`${audience}-${billing}`"
            class="home-pricing__board"
            :style="{ '--plan-cols': Math.min(Math.max(visibleOffers.length, 1), 4) }"
          >
            <article
              v-for="(offer, i) in visibleOffers"
              :key="offer.id"
              class="home-pricing__plan"
              :class="{ 'home-pricing__plan--featured': isFeatured(offer, visibleOffers) }"
              :style="{ '--plan-delay': `${i * 55}ms` }"
            >
              <div class="home-pricing__plan-head">
                <div class="home-pricing__plan-meta">
                  <h3 class="home-pricing__plan-name">
                    {{ offer.name || offer.code }}
                  </h3>
                  <span
                    v-if="isFeatured(offer, visibleOffers)"
                    class="home-pricing__badge"
                  >
                    <Star class="w-3 h-3" aria-hidden="true" />
                    Recommandé
                  </span>
                </div>
                <p class="home-pricing__plan-price">
                  <span class="home-pricing__currency">USD</span>
                  <span class="home-pricing__amount">{{ formatPrice(offer.priceUsd) }}</span>
                  <span class="home-pricing__period">{{ durationLabel(offer.durationMonths) }}</span>
                </p>
                <p class="home-pricing__plan-blurb">
                  {{ planBlurb(offer, i, visibleOffers.length) }}
                </p>
              </div>

              <button
                type="button"
                class="home-pricing__cta"
                :class="{ 'home-pricing__cta--featured': isFeatured(offer, visibleOffers) }"
                @click="openCheckout(offer)"
              >
                Souscrire
              </button>

              <ul class="home-pricing__features">
                <li
                  v-for="row in featureRows(offer, i, visibleOffers)"
                  :key="row.label"
                  class="home-pricing__feature"
                >
                  <span class="home-pricing__feature-label">{{ row.label }}</span>
                  <span
                    v-if="typeof row.value === 'boolean'"
                    class="home-pricing__feature-icon"
                    :class="row.value ? 'is-yes' : 'is-no'"
                    :aria-label="row.value ? 'Inclus' : 'Non inclus'"
                  >
                    <Check v-if="row.value" class="w-3.5 h-3.5" stroke-width="2.5" />
                    <X v-else class="w-3.5 h-3.5" />
                  </span>
                  <span v-else class="home-pricing__feature-value">{{ row.value }}</span>
                </li>
              </ul>
            </article>
          </div>
        </Transition>
      </div>
    </div>
  </section>
</template>

<style scoped>
.home-pricing {
  position: relative;
  padding: 3.75rem 0 4.5rem;
  background:
    linear-gradient(180deg, #f3f6fa 0%, #f7f9fc 38%, #ffffff 100%);
}

@media (min-width: 1024px) {
  .home-pricing {
    padding: 5.25rem 0 6rem;
  }
}

.home-pricing__shell {
  width: min(72rem, calc(100% - 2.75rem));
  max-width: 72rem;
  margin-inline: auto;
}

@media (min-width: 640px) {
  .home-pricing__shell {
    width: min(72rem, calc(100% - 4.5rem));
  }
}

@media (min-width: 1024px) {
  .home-pricing__shell {
    width: min(72rem, calc(100% - 7.5rem));
  }
}

.home-pricing__head {
  padding-bottom: 1.75rem;
  border-bottom: 1px solid color-mix(in srgb, var(--color-brand-dark) 14%, transparent);
}

.home-pricing__kicker {
  margin: 0 0 1rem;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--color-brand);
}

.home-pricing__head-row {
  display: grid;
  gap: 1rem;
}

@media (min-width: 900px) {
  .home-pricing__head-row {
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
    gap: 3rem;
    align-items: end;
  }
}

.home-pricing__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(1.85rem, 3.4vw, 2.65rem);
  font-weight: 750;
  letter-spacing: -0.035em;
  line-height: 1.12;
  color: var(--color-brand-dark);
  text-wrap: balance;
}

.home-pricing__lead {
  margin: 0;
  max-width: 32rem;
  font-size: 0.95rem;
  line-height: 1.65;
  color: var(--color-ink-muted);
}

@media (min-width: 900px) {
  .home-pricing__lead {
    justify-self: end;
    text-align: right;
  }
}

.home-pricing__controls {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin: 1.5rem 0 1.75rem;
}

@media (min-width: 768px) {
  .home-pricing__controls {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: 1.5rem;
  }
}

.home-pricing__audience {
  position: relative;
  display: inline-grid;
  grid-template-columns: 1fr 1fr;
  width: min(100%, 22rem);
  padding: 0.2rem;
  border: 1px solid color-mix(in srgb, var(--color-brand-dark) 16%, transparent);
  background: #fff;
}

.home-pricing__audience-glider {
  position: absolute;
  top: 0.2rem;
  left: 0.2rem;
  width: calc(50% - 0.2rem);
  height: calc(100% - 0.4rem);
  background: var(--color-brand-dark);
  pointer-events: none;
  transition: transform 0.38s cubic-bezier(0.22, 1, 0.36, 1);
  will-change: transform;
}

.home-pricing__audience-glider.is-student {
  transform: translateX(100%);
}

.home-pricing__audience-btn {
  position: relative;
  z-index: 1;
  min-height: 2.55rem;
  padding: 0.55rem 1rem;
  border: 0;
  background: transparent;
  color: var(--color-ink-muted);
  font-family: var(--font-display);
  font-size: 0.875rem;
  font-weight: 650;
  letter-spacing: -0.01em;
  cursor: pointer;
  transition: color 0.22s ease;
}

.home-pricing__audience-btn--on {
  color: #fff;
}

.home-pricing__billing {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 0.75rem;
}

.home-pricing__billing-label {
  margin-right: 0.25rem;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--color-brand-dark) 42%, transparent);
}

.home-pricing__billing-opt {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 2rem;
  padding: 0.25rem 0;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--color-ink-muted);
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  transition:
    color 0.15s ease,
    border-color 0.15s ease;
}

.home-pricing__billing-opt--on {
  color: var(--color-brand-dark);
  border-bottom-color: var(--color-brand);
}

.home-pricing__billing-opt:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.home-pricing__billing-tag {
  padding: 0.1rem 0.35rem;
  border: 1px solid color-mix(in srgb, var(--color-brand) 35%, transparent);
  background: color-mix(in srgb, var(--color-brand) 8%, white);
  color: var(--color-brand);
  font-size: 0.6rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.home-pricing__state {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 12rem;
  color: var(--color-ink-muted);
  font-size: 0.9375rem;
  text-align: center;
}

.home-pricing__state--error {
  color: var(--color-danger, #b91c1c);
}

.home-pricing__board {
  display: grid;
  gap: 1px;
  grid-template-columns: 1fr;
  background: color-mix(in srgb, var(--color-brand-dark) 14%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-brand-dark) 14%, transparent);
  box-shadow:
    0 1px 0 rgb(15 23 42 / 0.02),
    0 24px 48px rgb(13 47 92 / 0.05);
}

@media (min-width: 720px) {
  .home-pricing__board {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1100px) {
  .home-pricing__board {
    grid-template-columns: repeat(var(--plan-cols, 3), minmax(0, 1fr));
  }
}

.home-pricing__plan--shimmer {
  pointer-events: none;
  min-height: 20rem;
  animation: none;
}

.home-pricing__plan {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  min-width: 0;
  padding: 1.6rem 1.4rem 1.45rem;
  background: #fff;
  transition: background 0.2s ease;
  animation: pricing-plan-in 0.42s cubic-bezier(0.22, 1, 0.36, 1) both;
  animation-delay: var(--plan-delay, 0ms);
}

.home-pricing__plan:hover {
  background: #fbfcfe;
}

.home-pricing__plan--featured {
  position: relative;
  background: #f7faff;
  box-shadow: inset 0 3px 0 0 var(--color-brand);
}

.home-pricing__plan--featured:hover {
  background: #f4f8ff;
}

.home-pricing__plan-head {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}

.home-pricing__plan-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 0.75rem;
  min-height: 1.4rem;
}

.home-pricing__plan-name {
  margin: 0;
  font-family: var(--font-display);
  font-size: 0.95rem;
  font-weight: 650;
  letter-spacing: -0.015em;
  color: var(--color-brand-dark);
}

.home-pricing__badge {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.18rem 0.45rem;
  border: 1px solid color-mix(in srgb, var(--color-brand) 30%, transparent);
  background: #fff;
  color: var(--color-brand);
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.home-pricing__plan-price {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.35rem 0.45rem;
}

.home-pricing__currency {
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: color-mix(in srgb, var(--color-brand-dark) 48%, transparent);
}

.home-pricing__amount {
  font-family: var(--font-display);
  font-size: clamp(2.2rem, 4.2vw, 2.85rem);
  font-weight: 750;
  letter-spacing: -0.045em;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  color: var(--color-brand-dark);
}

.home-pricing__period {
  font-size: 0.8125rem;
  color: var(--color-ink-muted);
}

.home-pricing__plan-blurb {
  margin: 0;
  min-height: 2.6em;
  font-size: 0.8125rem;
  line-height: 1.55;
  color: var(--color-ink-muted);
}

.home-pricing__cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 2.75rem;
  margin-top: auto;
  padding: 0.7rem 1rem;
  border: 1px solid var(--color-brand-dark);
  background: #fff;
  color: var(--color-brand-dark);
  font-family: var(--font-display);
  font-size: 0.8125rem;
  font-weight: 650;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  cursor: pointer;
  transition:
    background 0.18s ease,
    color 0.18s ease,
    border-color 0.18s ease;
}

.home-pricing__cta:hover {
  background: var(--color-brand-dark);
  color: #fff;
}

.home-pricing__cta--featured {
  border-color: var(--color-brand);
  background: var(--color-brand);
  color: #fff;
}

.home-pricing__cta--featured:hover {
  background: var(--color-brand-dark);
  border-color: var(--color-brand-dark);
}

.home-pricing__features {
  margin: 0;
  padding: 0.15rem 0 0;
  list-style: none;
  border-top: 1px solid color-mix(in srgb, var(--color-brand-dark) 10%, transparent);
}

.home-pricing__feature {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  min-height: 2.4rem;
  padding: 0.45rem 0;
  border-bottom: 1px solid color-mix(in srgb, var(--color-brand-dark) 7%, transparent);
  font-size: 0.8rem;
}

.home-pricing__feature:last-child {
  border-bottom: 0;
}

.home-pricing__feature-label {
  color: var(--color-ink-muted);
}

.home-pricing__feature-value {
  flex-shrink: 0;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  color: var(--color-brand-dark);
}

.home-pricing__feature-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 1.15rem;
  height: 1.15rem;
}

.home-pricing__feature-icon.is-yes {
  color: var(--color-brand);
}

.home-pricing__feature-icon.is-no {
  color: var(--color-ink-faint);
}

.home-pricing__stage {
  position: relative;
  overflow: hidden;
}

@keyframes pricing-plan-in {
  from {
    opacity: 0;
    transform: translateY(0.55rem);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* out-in : pas de position absolute (sinon la FAQ remonte sur les plans) */
.pricing-swap-left-enter-active,
.pricing-swap-left-leave-active,
.pricing-swap-right-enter-active,
.pricing-swap-right-leave-active {
  transition:
    opacity 0.22s ease,
    transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.pricing-swap-left-enter-from {
  opacity: 0;
  transform: translateX(0.85rem);
}

.pricing-swap-left-leave-to {
  opacity: 0;
  transform: translateX(-0.65rem);
}

.pricing-swap-right-enter-from {
  opacity: 0;
  transform: translateX(-0.85rem);
}

.pricing-swap-right-leave-to {
  opacity: 0;
  transform: translateX(0.65rem);
}

@media (prefers-reduced-motion: reduce) {
  .home-pricing__audience-glider,
  .home-pricing__audience-btn,
  .pricing-swap-left-enter-active,
  .pricing-swap-left-leave-active,
  .pricing-swap-right-enter-active,
  .pricing-swap-right-leave-active,
  .home-pricing__plan {
    transition: none;
    animation: none;
  }

  .home-pricing__audience-glider.is-student {
    transform: translateX(100%);
  }
}

@media (max-width: 719px) {
  .home-pricing__plan {
    padding: 1.4rem 1.15rem 1.3rem;
  }
}
</style>
