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
  CreditCard,
  Lock,
  ShieldCheck,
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

const tabs: { id: AudienceTab; label: string }[] = [
  { id: 'TEACHER', label: 'Enseignant' },
  { id: 'STUDENT', label: 'Étudiant' },
]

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

function planBlurb(offer: OfferView, index: number, total: number) {
  if (offer.description?.trim()) return offer.description.trim()
  if (audience.value === 'TEACHER') {
    if (total <= 1) return 'Pour concevoir, diffuser et suivre vos épreuves en ligne.'
    if (index === 0) return 'Idéal pour démarrer vos évaluations en ligne.'
    if (index === total - 1) return 'Pour les équipes et volumes importants.'
    return 'Le meilleur équilibre pour une pratique régulière.'
  }
  if (total <= 1) return 'Pour passer vos épreuves et suivre vos résultats.'
  if (index === 0) return 'Pour rejoindre vos premières sessions.'
  if (index === total - 1) return 'Accès prolongé et suivi complet.'
  return 'Pour un semestre ou une année d’évaluations.'
}

function isFeatured(offer: OfferView, list: OfferView[]) {
  if (list.length < 2) return false
  const mid = list[Math.floor((list.length - 1) / 2)]
  return mid?.id === offer.id
}

function featureRows(_offer: OfferView, index: number, list: OfferView[]): FeatureRow[] {
  const tier = list.length <= 1 ? 2 : index
  const top = list.length - 1

  if (audience.value === 'TEACHER') {
    return [
      {
        label: 'Évaluations actives',
        value: tier === 0 ? '5' : tier >= top && list.length > 2 ? 'Illimité' : '30',
      },
      { label: 'Diffusion par code', value: true },
      { label: 'Suivi & correction', value: true },
      { label: 'Analytics détaillés', value: tier >= 1 },
      { label: 'Exports des résultats', value: tier >= 1 },
      { label: 'Support prioritaire', value: tier >= top && list.length > 1 },
    ]
  }

  return [
    { label: 'Sessions accessibles', value: 'Illimité' },
    { label: 'Historique des passages', value: true },
    { label: 'Résultats détaillés', value: true },
    { label: 'Droit Ludique & quiz', value: tier >= 1 },
    { label: 'Rappels & calendrier', value: tier >= 1 },
    { label: 'Support prioritaire', value: tier >= top && list.length > 1 },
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
  <section id="tarifs" class="home-pricing scroll-mt-20" aria-labelledby="home-pricing-title">
    <div class="home-pricing__shell">
      <header v-reveal class="home-pricing__head">
        <p class="home-pricing__kicker">Tarifs</p>
        <h2 id="home-pricing-title" class="home-pricing__title">
          Un abonnement clair,<br />pensé pour durer
        </h2>
        <p class="home-pricing__lead">
          Choisissez votre profil, comparez les plans, puis payez en toute confiance :
          Mobile Money ou carte bancaire.
        </p>
      </header>

      <div
        v-reveal="{ delay: 40 }"
        class="home-pricing__audience"
        role="tablist"
        aria-label="Audience"
      >
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          role="tab"
          class="home-pricing__audience-btn"
          :class="{ 'home-pricing__audience-btn--on': audience === tab.id }"
          :aria-selected="audience === tab.id"
          @click="audience = tab.id"
        >
          {{ tab.label }}
        </button>
      </div>

      <div
        v-if="hasMonthlyOffers || hasAnnualOffers"
        v-reveal="{ delay: 70 }"
        class="home-pricing__billing"
        role="group"
        aria-label="Période de facturation"
      >
        <button
          type="button"
          class="home-pricing__billing-opt"
          :class="{ 'home-pricing__billing-opt--on': billing === 'monthly' }"
          :disabled="!hasMonthlyOffers"
          @click="billing = 'monthly'"
        >
          Mensuel
        </button>
        <button
          type="button"
          class="home-pricing__billing-opt"
          :class="{ 'home-pricing__billing-opt--on': billing === 'annual' }"
          :disabled="!hasAnnualOffers"
          @click="billing = 'annual'"
        >
          Annuel
          <span v-if="hasAnnualOffers" class="home-pricing__billing-tag">Économisez</span>
        </button>
      </div>

      <div
        v-if="loading"
        class="home-pricing__grid home-pricing__grid--shimmer"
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
          <div class="home-pricing__plan-head space-y-3">
            <div class="flex items-center justify-between gap-3">
              <AppSkeleton width="8rem" height="1.1rem" />
              <AppSkeleton v-if="i === 2" width="5.5rem" height="1.35rem" rounded="full" />
            </div>
            <AppSkeleton width="90%" height="0.75rem" />
            <AppSkeleton width="70%" height="0.75rem" />
            <div class="flex items-end gap-2 pt-2">
              <AppSkeleton width="1.25rem" height="1.25rem" />
              <AppSkeleton width="4.5rem" height="2.25rem" />
              <AppSkeleton width="3.5rem" height="0.85rem" />
            </div>
          </div>
          <AppSkeleton height="2.85rem" />
          <div class="space-y-3 pt-1">
            <div v-for="f in 5" :key="f" class="flex items-center justify-between gap-3">
              <AppSkeleton width="55%" height="0.7rem" />
              <AppSkeleton width="1.1rem" height="1.1rem" rounded="full" />
            </div>
          </div>
        </article>
      </div>

      <p v-else-if="error" class="home-pricing__state home-pricing__state--error">
        {{ error }}
      </p>

      <div
        v-else
        class="home-pricing__grid"
        :style="{ '--plan-cols': Math.min(Math.max(visibleOffers.length, 1), 4) }"
      >
        <article
          v-for="(offer, i) in visibleOffers"
          :key="offer.id"
          v-reveal="{ delay: 80 + i * 70 }"
          class="home-pricing__plan"
          :class="{ 'home-pricing__plan--featured': isFeatured(offer, visibleOffers) }"
        >
          <div class="home-pricing__plan-head">
            <div class="home-pricing__plan-title-row">
              <h3 class="home-pricing__plan-name">
                {{ offer.name || offer.code }}
              </h3>
              <span
                v-if="isFeatured(offer, visibleOffers)"
                class="home-pricing__badge"
              >
                <Star class="w-3 h-3" aria-hidden="true" />
                Populaire
              </span>
            </div>
            <p class="home-pricing__plan-blurb">
              {{ planBlurb(offer, i, visibleOffers.length) }}
            </p>
            <p class="home-pricing__plan-price">
              <span class="home-pricing__currency">$</span>
              <span class="home-pricing__amount">{{ formatPrice(offer.priceUsd) }}</span>
              <span class="home-pricing__period">{{ durationLabel(offer.durationMonths) }}</span>
            </p>
          </div>

          <button
            type="button"
            class="home-pricing__cta"
            :class="{ 'home-pricing__cta--featured': isFeatured(offer, visibleOffers) }"
            @click="openCheckout(offer)"
          >
            Choisir ce plan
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

      <div v-reveal="{ delay: 180 }" class="home-pricing__foot">
        <div class="home-pricing__trust-row">
          <span class="home-pricing__trust-item">
            <Lock class="w-3.5 h-3.5" aria-hidden="true" />
            Paiement chiffré
          </span>
          <span class="home-pricing__trust-item">
            <ShieldCheck class="w-3.5 h-3.5" aria-hidden="true" />
            Mobile Money &amp; carte
          </span>
          <span class="home-pricing__trust-item">
            <CreditCard class="w-3.5 h-3.5" aria-hidden="true" />
            Suivi du paiement en direct
          </span>
        </div>
        <a href="#faq" class="home-pricing__foot-link">Des questions ? Voir la FAQ</a>
      </div>
    </div>

  </section>
</template>

<style scoped>
.home-pricing {
  padding: 5rem 0 5.5rem;
  background:
    radial-gradient(ellipse 70% 45% at 50% -10%, color-mix(in srgb, var(--color-brand) 8%, transparent), transparent 70%),
    linear-gradient(180deg, #f8fafc 0%, #ffffff 42%, #ffffff 100%);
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
  max-width: 38rem;
  margin: 0 auto 2rem;
  text-align: center;
}

.home-pricing__kicker {
  margin: 0 0 0.55rem;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--color-accent);
}

.home-pricing__title {
  margin: 0;
  font-family: var(--font-sans);
  font-size: clamp(1.85rem, 3.6vw, 2.75rem);
  font-weight: 800;
  letter-spacing: -0.035em;
  line-height: 1.12;
  color: var(--color-brand-dark);
  text-wrap: balance;
}

.home-pricing__lead {
  margin: 1rem auto 0;
  max-width: 32rem;
  font-size: 1rem;
  line-height: 1.65;
  color: var(--color-ink-muted);
}

.home-pricing__audience {
  display: flex;
  justify-content: center;
  gap: 2rem;
  margin-bottom: 1.25rem;
  border-bottom: 1px solid var(--color-line);
}

.home-pricing__audience-btn {
  position: relative;
  padding: 0.7rem 0.1rem 0.95rem;
  border: 0;
  background: transparent;
  color: var(--color-ink-muted);
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
  transition: color 0.15s ease;
}

.home-pricing__audience-btn::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 2px;
  background: transparent;
  transition: background 0.15s ease;
}

.home-pricing__audience-btn--on {
  color: var(--color-brand-dark);
}

.home-pricing__audience-btn--on::after {
  background: var(--color-brand-dark);
}

.home-pricing__billing {
  display: flex;
  align-items: center;
  gap: 0.2rem;
  margin: 0 auto 2.25rem;
  padding: 0.22rem;
  border: 1px solid var(--color-line);
  border-radius: 0.5rem;
  background: white;
  width: fit-content;
  box-shadow: 0 8px 24px rgb(15 23 42 / 0.04);
}

.home-pricing__billing-opt {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 2.25rem;
  padding: 0.35rem 1.05rem;
  border: 0;
  border-radius: 0.35rem;
  background: transparent;
  color: var(--color-ink-muted);
  font-size: 0.8125rem;
  font-weight: 650;
  cursor: pointer;
}

.home-pricing__billing-opt--on {
  background: var(--color-brand-dark);
  color: white;
}

.home-pricing__billing-opt:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.home-pricing__billing-tag {
  padding: 0.12rem 0.4rem;
  border-radius: 0.25rem;
  background: color-mix(in srgb, #16a34a 18%, white);
  color: #15803d;
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  text-transform: uppercase;
}

.home-pricing__billing-opt--on .home-pricing__billing-tag {
  background: rgb(255 255 255 / 0.18);
  color: white;
}

.home-pricing__state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  min-height: 12rem;
  color: var(--color-ink-muted);
  font-size: 0.9375rem;
  text-align: center;
}

.home-pricing__state--error {
  color: var(--color-danger, #b91c1c);
}

.home-pricing__plan--shimmer {
  pointer-events: none;
  min-height: 22rem;
}

.home-pricing__grid--shimmer {
  margin-top: 0.25rem;
}

.home-pricing__grid {
  display: grid;
  gap: 1.1rem;
  grid-template-columns: 1fr;
  align-items: stretch;
}

@media (min-width: 640px) {
  .home-pricing__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1100px) {
  .home-pricing__grid {
    grid-template-columns: repeat(var(--plan-cols, 3), minmax(0, 1fr));
    gap: 1.25rem;
  }
}

.home-pricing__plan {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
  min-width: 0;
  padding: 1.6rem 1.35rem 1.4rem;
  background: white;
  border: 1px solid color-mix(in srgb, var(--color-line) 85%, var(--color-brand));
  border-radius: 1rem;
  box-shadow:
    0 1px 0 rgb(15 23 42 / 0.03),
    0 18px 40px rgb(13 71 161 / 0.06);
  transition:
    transform 0.22s ease,
    box-shadow 0.22s ease,
    border-color 0.22s ease;
}

.home-pricing__plan:hover {
  transform: translateY(-3px);
  box-shadow:
    0 1px 0 rgb(15 23 42 / 0.03),
    0 24px 48px rgb(13 71 161 / 0.1);
}

.home-pricing__plan--featured {
  background: linear-gradient(
    165deg,
    color-mix(in srgb, var(--color-accent-light) 92%, white) 0%,
    white 55%
  );
  border-color: color-mix(in srgb, var(--color-brand) 28%, var(--color-line));
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--color-brand) 12%, transparent),
    0 22px 50px rgb(13 71 161 / 0.12);
}

.home-pricing__plan-head {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.home-pricing__plan-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.65rem;
}

.home-pricing__plan-name {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 750;
  letter-spacing: -0.02em;
  color: var(--color-ink);
}

.home-pricing__badge {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.22rem 0.55rem;
  border-radius: 0.35rem;
  background: var(--color-brand-dark);
  color: white;
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.03em;
}

.home-pricing__plan-blurb {
  margin: 0;
  min-height: 2.7em;
  font-size: 0.84rem;
  line-height: 1.5;
  color: var(--color-ink-muted);
}

.home-pricing__plan-price {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.15rem 0.3rem;
  margin-top: 0.2rem;
}

.home-pricing__currency {
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--color-brand);
}

.home-pricing__amount {
  font-size: clamp(2.1rem, 4.5vw, 2.65rem);
  font-weight: 800;
  letter-spacing: -0.045em;
  line-height: 1;
  color: var(--color-ink);
}

.home-pricing__period {
  font-size: 0.84rem;
  color: var(--color-ink-muted);
}

.home-pricing__cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 2.9rem;
  padding: 0.75rem 1rem;
  border: 1px solid var(--color-brand-dark);
  border-radius: 0.55rem;
  background: white;
  color: var(--color-brand-dark);
  font-size: 0.9rem;
  font-weight: 650;
  cursor: pointer;
  transition:
    background 0.15s ease,
    color 0.15s ease,
    border-color 0.15s ease,
    transform 0.15s ease;
}

.home-pricing__cta:hover {
  background: color-mix(in srgb, var(--color-brand) 6%, white);
}

.home-pricing__cta--featured {
  border-color: transparent;
  background: var(--color-brand-dark);
  color: white;
}

.home-pricing__cta--featured:hover {
  background: var(--color-brand);
}

.home-pricing__cta:active {
  transform: scale(0.985);
}

.home-pricing__features {
  margin: 0;
  padding: 0.2rem 0 0;
  list-style: none;
  display: grid;
  border-top: 1px solid color-mix(in srgb, var(--color-line) 80%, transparent);
}

.home-pricing__feature {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  min-height: 2.6rem;
  padding: 0.55rem 0;
  border-bottom: 1px solid color-mix(in srgb, var(--color-line) 65%, transparent);
  font-size: 0.8125rem;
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
  color: var(--color-ink);
}

.home-pricing__feature-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 1.35rem;
  height: 1.35rem;
  border-radius: 0.3rem;
}

.home-pricing__feature-icon.is-yes {
  background: color-mix(in srgb, #16a34a 14%, white);
  color: #15803d;
}

.home-pricing__feature-icon.is-no {
  background: color-mix(in srgb, var(--color-ink-faint) 16%, white);
  color: var(--color-ink-faint);
}

.home-pricing__foot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.15rem;
  margin-top: 2.35rem;
}

.home-pricing__trust-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.65rem 1.35rem;
}

.home-pricing__trust-item {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.78rem;
  font-weight: 550;
  color: var(--color-ink-muted);
}

.home-pricing__foot-link {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-brand);
  text-decoration: none;
  border-bottom: 1px solid color-mix(in srgb, var(--color-brand) 30%, transparent);
}

.home-pricing__foot-link:hover {
  border-bottom-color: var(--color-brand);
}

@media (max-width: 639px) {
  .home-pricing__plan {
    padding: 1.35rem 1.1rem 1.25rem;
  }

  .home-pricing__audience {
    gap: 1.35rem;
  }

}
</style>
