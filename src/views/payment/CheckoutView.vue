<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import {
  getPaymentHistory,
  getSubscriptionStatus,
  interpretPaymentStatus,
  listPaymentDevises,
  listPaymentOffers,
  subscribeWithCard,
  subscribeWithMobileMoney,
  type Paiement,
  type PaymentOutcome,
} from '@/api/payment'
import type { Devise, OfferView } from '@/api/types'
import { extractApiError } from '@/api/client'
import { phoneForMobileMoneyApi, validateCdPhone } from '@/utils/auth'
import AppLogo from '@/components/brand/AppLogo.vue'
import AppPhoneInput from '@/components/ui/AppPhoneInput.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import AppShimmerForm from '@/components/loading/AppShimmerForm.vue'
import {
  Check,
  CreditCard,
  LoaderCircle,
  Lock,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  X,
} from '@lucide/vue'

type PayMethod = 'mobile' | 'card'
type Phase = 'form' | 'waiting' | 'success' | 'failed'

const POLL_MS = 3500
const WAIT_TIMEOUT_MS = 8 * 60 * 1000

const route = useRoute()
const router = useRouter()

const offers = ref<OfferView[]>([])
const devises = ref<Devise[]>([])
const loading = ref(true)
const loadError = ref('')

const offer = ref<OfferView | null>(null)
const payMethod = ref<PayMethod>('mobile')
const deviseId = ref<number | null>(null)
const phone = ref('')
const phoneError = ref('')
const payLoading = ref(false)
const formError = ref('')

const phase = ref<Phase>('form')
const phaseMessage = ref('')
const waitHint = ref('Validez la demande sur votre téléphone (PIN Mobile Money).')
const elapsedSec = ref(0)
const pollCount = ref(0)
/** Lien FlexPaie carte (redirection + secours si le navigateur bloque). */
const cardPaymentUrl = ref('')

const baselinePaymentId = ref<number | null>(null)
const baselinePremium = ref(false)
const startedAt = ref(0)

let pollTimer: ReturnType<typeof setInterval> | null = null
let tickTimer: ReturnType<typeof setInterval> | null = null

const selectedDevise = computed(() =>
  devises.value.find((d) => d.id === deviseId.value) ?? null,
)

const localAmountLabel = computed(() => {
  const o = offer.value
  const d = selectedDevise.value
  if (!o?.priceUsd || !d) return null
  const rate = d.tauxLocal ?? 1
  const code = (d.code || 'USD').toUpperCase()
  if (code === 'USD' || rate === 1) return null
  return `≈ ${Math.round(o.priceUsd * rate).toLocaleString('fr-FR')}\u00a0${code}`
})

const maskedPhone = computed(() => {
  const digits = phoneForMobileMoneyApi(phone.value)
  if (digits.length < 8) return phone.value
  return `+${digits.slice(0, 3)} ${digits.slice(3, 6)} *** ${digits.slice(-3)}`
})

const waitProgress = computed(() =>
  Math.min(100, Math.round((elapsedSec.value * 1000) / WAIT_TIMEOUT_MS * 100)),
)

function durationPlain(months?: number) {
  if (months == null) return 'Abonnement'
  if (months === 1) return '1 mois'
  if (months === 12) return '1 an'
  return `${months} mois`
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
  if (tickTimer) {
    clearInterval(tickTimer)
    tickTimer = null
  }
}

function goHomeAfterSuccess() {
  void router.replace('/account/abonnement')
}

async function snapshotBaseline() {
  try {
    const status = await getSubscriptionStatus()
    baselinePaymentId.value = status.lastPayment?.id ?? null
    baselinePremium.value = !!status.premium
  } catch {
    baselinePaymentId.value = null
    baselinePremium.value = false
  }
}

function outcomeFromPayment(p: Paiement | null | undefined, offerId: number): PaymentOutcome | null {
  if (!p) return null
  if (p.offerId != null && Number.isFinite(p.offerId) && p.offerId !== offerId) {
    // Autre offre - ignorer sauf si c’est clairement un nouveau paiement sans offerId
  }
  const outcome = interpretPaymentStatus(p.status)
  if (outcome === 'unknown') {
    // Statut numérique FlexPay parfois stocké tel quel
    if (String(p.status) === '0') return 'success'
    if (p.status && String(p.status) !== '0' && /^\d+$/.test(String(p.status))) return 'failed'
  }
  return outcome
}

async function checkPaymentResult(): Promise<'pending' | 'success' | 'failed'> {
  const offerId = offer.value?.id
  if (offerId == null) return 'pending'

  try {
    const [status, history] = await Promise.all([
      getSubscriptionStatus().catch(() => null),
      getPaymentHistory().catch(() => [] as Paiement[]),
    ])

    if (status?.premium && !baselinePremium.value) return 'success'

    const activeForOffer = status?.subscriptions?.find(
      (s) => s.active && s.offer?.id === offerId,
    )
    if (activeForOffer && Date.now() - startedAt.value > 2500) {
      return 'success'
    }

    const candidates: Paiement[] = []
    if (status?.lastPayment) candidates.push(status.lastPayment)
    for (const p of history) {
      if (p.offerId == null || p.offerId === offerId) candidates.push(p)
    }

    // Nouveaux paiements, ou même id dont le statut est devenu terminal (callback opérateur)
    const fresh = candidates.filter((p) => {
      if (p.offerId != null && p.offerId !== offerId) return false
      if (p.id == null || baselinePaymentId.value == null) return true
      if (p.id > baselinePaymentId.value) return true
      if (p.id === baselinePaymentId.value) {
        const o = interpretPaymentStatus(p.status)
        return o === 'success' || o === 'failed'
      }
      return false
    })

    for (const p of fresh) {
      const outcome = outcomeFromPayment(p, offerId)
      if (outcome === 'success') return 'success'
      if (outcome === 'failed') {
        phaseMessage.value =
          p.description ||
          'Le paiement a été refusé (PIN incorrect, solde insuffisant ou annulation).'
        return 'failed'
      }
    }
  } catch {
    /* réseau - on continue à attendre */
  }
  return 'pending'
}

async function pollOnce() {
  pollCount.value += 1
  const result = await checkPaymentResult()
  if (result === 'success') {
    stopPolling()
    phase.value = 'success'
    phaseMessage.value = 'Paiement confirmé. Votre abonnement est actif.'
    return
  }
  if (result === 'failed') {
    stopPolling()
    phase.value = 'failed'
    return
  }
  if (Date.now() - startedAt.value > WAIT_TIMEOUT_MS) {
    stopPolling()
    phase.value = 'failed'
    phaseMessage.value =
      'Délai dépassé. Si vous avez validé sur le téléphone, vérifiez à nouveau ou réessayez.'
  }
}

function startWaiting(message: string) {
  phase.value = 'waiting'
  phaseMessage.value = message
  waitHint.value = 'Ouvrez la notification Mobile Money et saisissez votre PIN.'
  elapsedSec.value = 0
  pollCount.value = 0
  startedAt.value = Date.now()
  stopPolling()
  tickTimer = setInterval(() => {
    elapsedSec.value = Math.floor((Date.now() - startedAt.value) / 1000)
  }, 1000)
  void pollOnce()
  pollTimer = setInterval(() => {
    void pollOnce()
  }, POLL_MS)
}

async function submitPayment() {
  const o = offer.value
  if (!o || deviseId.value == null) {
    formError.value = 'Choisissez une devise.'
    return
  }

  formError.value = ''
  phoneError.value = ''

  if (payMethod.value === 'mobile') {
    const err = validateCdPhone(phone.value)
    if (err) {
      phoneError.value = err
      return
    }
    const mm = phoneForMobileMoneyApi(phone.value)
    if (!/^243[89]\d{8}$/.test(mm)) {
      phoneError.value = 'Numéro Mobile Money invalide (9 chiffres RDC, ex. 854434602).'
      return
    }
  }

  payLoading.value = true
  try {
    await snapshotBaseline()

    if (payMethod.value === 'card') {
      const res = await subscribeWithCard({
        deviseId: deviseId.value,
        offerId: o.id,
        audience: o.audience,
      })
      if (res.code != null && String(res.code) !== '0' && !res.url) {
        formError.value = res.message || 'Paiement carte refusé.'
        return
      }
      if (res.url) {
        cardPaymentUrl.value = res.url
        try {
          sessionStorage.setItem(
            'lawapp_pending_card_pay',
            JSON.stringify({ offerId: o.id, at: Date.now() }),
          )
        } catch {
          /* ignore */
        }
        phase.value = 'waiting'
        phaseMessage.value =
          res.message || 'Redirection vers la page sécurisée FlexPaie…'
        waitHint.value = 'Finalisez le paiement carte, puis vous reviendrez sur LawApp50.'
        // Laisse le temps d’afficher le lien de secours avant la redirection.
        window.setTimeout(() => {
          window.location.assign(res.url!)
        }, 250)
        return
      }
      formError.value =
        res.message ||
        'Aucun lien de paiement carte reçu. Réessayez ou contactez le support.'
      return
    }

    const res = await subscribeWithMobileMoney({
      phone: phoneForMobileMoneyApi(phone.value),
      deviseId: deviseId.value,
      offerId: o.id,
      audience: o.audience,
    })

    if (res.code != null && String(res.code) !== '0') {
      formError.value = res.message || 'Impossible d’envoyer la demande Mobile Money.'
      return
    }

    startWaiting(
      res.message ||
        'Demande envoyée. Confirmez le paiement sur votre téléphone.',
    )
  } catch (e) {
    formError.value = extractApiError(e)
  } finally {
    payLoading.value = false
  }
}

function retryForm() {
  stopPolling()
  phase.value = 'form'
  phaseMessage.value = ''
  formError.value = ''
  cardPaymentUrl.value = ''
}

function resumeWaiting() {
  startWaiting('Nouvelle vérification du paiement en cours…')
}

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const offerId = Number(route.query.offer)
    const [offerList, deviseList] = await Promise.all([
      listPaymentOffers(),
      listPaymentDevises(),
    ])
    offers.value = offerList
    devises.value = deviseList
    if (!deviseId.value && deviseList.length) {
      const usd = deviseList.find((d) => (d.code || '').toUpperCase() === 'USD')
      deviseId.value = usd?.id ?? deviseList[0]!.id
    }

    const found = offerList.find((o) => o.id === offerId) ?? null
    if (!found) {
      loadError.value = 'Offre introuvable. Revenez aux tarifs pour choisir un plan.'
      offer.value = null
      return
    }
    offer.value = found

    // Reprise éventuelle après login
    try {
      sessionStorage.removeItem('lawapp_pending_offer')
    } catch {
      /* private mode */
    }

    // Retour depuis FlexPaie (approve / cancel / decline → /paiement?offer=…)
    let resumeCard = false
    try {
      const raw = sessionStorage.getItem('lawapp_pending_card_pay')
      if (raw) {
        const pending = JSON.parse(raw) as { offerId?: number; at?: number }
        if (pending.offerId === found.id && Date.now() - (pending.at ?? 0) < 30 * 60 * 1000) {
          resumeCard = true
        }
        sessionStorage.removeItem('lawapp_pending_card_pay')
      }
    } catch {
      /* ignore */
    }
    const statusHint = String(route.query.status || route.query.result || '').toLowerCase()
    if (resumeCard || statusHint) {
      payMethod.value = 'card'
      if (/fail|cancel|decline|error|ko/.test(statusHint)) {
        phase.value = 'failed'
        phaseMessage.value = 'Paiement carte non confirmé. Vous pouvez réessayer.'
      } else {
        await snapshotBaseline()
        startWaiting('Retour du paiement carte. Vérification en cours…')
      }
    }
  } catch {
    loadError.value = 'Impossible de charger le paiement. Réessayez.'
  } finally {
    loading.value = false
  }
}

watch(
  () => route.query.offer,
  () => {
    void load()
  },
)

onMounted(() => {
  void load()
})

onBeforeUnmount(() => {
  stopPolling()
})
</script>

<template>
  <div class="pay-page">
    <header class="pay-page__top">
      <RouterLink to="/" class="pay-page__brand" aria-label="LawApp50 accueil">
        <AppLogo size="sm" />
      </RouterLink>
      <button
        v-if="phase === 'form'"
        type="button"
        class="pay-page__abort"
        @click="router.push('/#tarifs')"
      >
        Annuler
      </button>
    </header>

    <div
      v-if="loading"
      class="pay-page__shell pay-page__shell--shimmer"
      aria-busy="true"
      aria-label="Préparation du paiement"
    >
      <aside class="pay-page__summary pay-page__summary--shimmer">
        <AppSkeleton width="9rem" height="0.7rem" class="pay-shimmer--on-dark" />
        <AppSkeleton width="14rem" height="1.75rem" class="pay-shimmer--on-dark mt-3" />
        <div class="pay-page__order pay-page__order--shimmer mt-6 space-y-3">
          <div class="flex justify-between gap-4">
            <div class="flex-1 space-y-2">
              <AppSkeleton width="70%" height="1rem" class="pay-shimmer--on-dark" />
              <AppSkeleton width="40%" height="0.75rem" class="pay-shimmer--on-dark" />
            </div>
            <AppSkeleton width="3.5rem" height="1.25rem" class="pay-shimmer--on-dark" />
          </div>
          <AppSkeleton width="100%" height="2.5rem" class="pay-shimmer--on-dark" />
        </div>
        <div class="mt-8 space-y-2">
          <AppSkeleton width="10rem" height="0.75rem" class="pay-shimmer--on-dark" />
          <AppSkeleton width="14rem" height="0.75rem" class="pay-shimmer--on-dark" />
        </div>
      </aside>
      <main class="pay-page__main pay-page__main--shimmer">
        <AppSkeleton width="8rem" height="0.75rem" class="mb-4" />
        <div class="pay-shimmer-methods">
          <AppSkeleton height="4.25rem" />
          <AppSkeleton height="4.25rem" />
        </div>
        <AppSkeleton width="6rem" height="0.75rem" class="mt-6 mb-3" />
        <AppShimmerForm :fields="2" />
      </main>
    </div>

    <div v-else-if="loadError" class="pay-page__state pay-page__state--err">
      <p>{{ loadError }}</p>
      <RouterLink to="/#tarifs" class="pay-page__link">Retour aux tarifs</RouterLink>
    </div>

    <div v-else-if="offer" class="pay-page__shell">
      <!-- Colonne récap -->
      <aside class="pay-page__summary">
        <p class="pay-page__eyebrow">Abonnement LawApp50</p>
        <h1 class="pay-page__title">
          {{ phase === 'waiting' ? 'Confirmation en cours' : phase === 'success' ? 'Paiement réussi' : phase === 'failed' ? 'Paiement non abouti' : 'Paiement sécurisé' }}
        </h1>

        <div class="pay-page__order">
          <div class="pay-page__order-row">
            <div>
              <p class="pay-page__order-name">{{ offer.name || offer.code }}</p>
              <p class="pay-page__order-meta">{{ durationPlain(offer.durationMonths) }}</p>
            </div>
            <p class="pay-page__order-price">${{ offer.priceUsd ?? '-' }}</p>
          </div>
          <div class="pay-page__order-total">
            <span>Total</span>
            <strong>${{ offer.priceUsd ?? '-' }}</strong>
          </div>
          <p v-if="localAmountLabel" class="pay-page__order-local">{{ localAmountLabel }}</p>
        </div>

        <ul class="pay-page__trust">
          <li><Lock class="w-4 h-4" /> Paiement chiffré</li>
          <li><ShieldCheck class="w-4 h-4" /> Confirmation après validation téléphone</li>
        </ul>
      </aside>

      <!-- Colonne action -->
      <main class="pay-page__main">
        <!-- WAITING -->
        <div v-if="phase === 'waiting'" class="pay-wait">
          <div class="pay-wait__pulse" aria-hidden="true">
            <CreditCard v-if="payMethod === 'card'" class="w-8 h-8" />
            <Smartphone v-else class="w-8 h-8" />
          </div>
          <h2 class="pay-wait__title">
            {{ payMethod === 'card' ? 'Paiement carte FlexPaie' : 'Vérifiez votre téléphone' }}
          </h2>
          <p class="pay-wait__lead">{{ phaseMessage }}</p>
          <p v-if="payMethod === 'mobile'" class="pay-wait__phone">
            Demande envoyée au <strong>{{ maskedPhone }}</strong>
          </p>

          <div v-if="payMethod === 'card' && cardPaymentUrl" class="pay-wait__card-link">
            <p class="pay-wait__hint">{{ waitHint }}</p>
            <a
              class="pay-btn pay-btn--primary"
              :href="cardPaymentUrl"
              rel="noopener noreferrer"
            >
              <CreditCard class="w-4 h-4" />
              Ouvrir la page de paiement
            </a>
          </div>

          <ol v-if="payMethod === 'mobile'" class="pay-wait__steps">
            <li>Ouvrez la notification Mobile Money</li>
            <li>Saisissez votre PIN (attention aux erreurs)</li>
            <li>Assurez-vous d’avoir un solde suffisant</li>
            <li>Restez sur cette page, le résultat s’affiche ici</li>
          </ol>
          <ol v-else class="pay-wait__steps">
            <li>Vous êtes redirigé vers FlexPaie</li>
            <li>Saisissez vos informations de carte</li>
            <li>Revenez ensuite sur LawApp50 pour la confirmation</li>
          </ol>

          <div class="pay-wait__bar" aria-hidden="true">
            <span :style="{ width: `${waitProgress}%` }" />
          </div>
          <p class="pay-wait__meta">
            En attente de confirmation · {{ elapsedSec }}s
            <span v-if="pollCount"> · vérif. {{ pollCount }}</span>
          </p>

          <div class="pay-wait__actions">
            <button type="button" class="pay-btn pay-btn--ghost" :disabled="payLoading" @click="pollOnce">
              <RefreshCw class="w-4 h-4" />
              Vérifier maintenant
            </button>
            <button type="button" class="pay-btn pay-btn--ghost" @click="retryForm">
              {{ payMethod === 'card' ? 'Changer de moyen' : 'Changer de numéro' }}
            </button>
          </div>
        </div>

        <!-- SUCCESS -->
        <div v-else-if="phase === 'success'" class="pay-result pay-result--ok">
          <div class="pay-result__icon">
            <Check class="w-7 h-7" stroke-width="2.5" />
          </div>
          <h2>Abonnement activé</h2>
          <p>{{ phaseMessage }}</p>
          <button type="button" class="pay-btn pay-btn--primary" @click="goHomeAfterSuccess">
            Accéder à mon espace
          </button>
        </div>

        <!-- FAILED -->
        <div v-else-if="phase === 'failed'" class="pay-result pay-result--ko">
          <div class="pay-result__icon pay-result__icon--ko">
            <X class="w-7 h-7" stroke-width="2.5" />
          </div>
          <h2>Paiement non confirmé</h2>
          <p>
            {{
              phaseMessage ||
              'Le push a peut‑être été refusé (mauvais PIN, solde insuffisant ou annulation).'
            }}
          </p>
          <div class="pay-wait__actions">
            <button type="button" class="pay-btn pay-btn--primary" @click="retryForm">
              Réessayer
            </button>
            <button type="button" class="pay-btn pay-btn--ghost" @click="resumeWaiting">
              Relancer la vérification
            </button>
          </div>
        </div>

        <!-- FORM -->
        <div v-else class="pay-form">
          <p class="pay-form__step">1 · Moyen de paiement</p>
          <div class="pay-form__methods" role="radiogroup">
            <button
              type="button"
              class="pay-form__method"
              :class="{ 'is-on': payMethod === 'mobile' }"
              role="radio"
              :aria-checked="payMethod === 'mobile'"
              @click="payMethod = 'mobile'"
            >
              <span class="pay-form__method-icon"><Smartphone class="w-5 h-5" /></span>
              <span>
                <strong>Mobile Money</strong>
                <small>Notification + PIN sur le téléphone</small>
              </span>
            </button>
            <button
              type="button"
              class="pay-form__method"
              :class="{ 'is-on': payMethod === 'card' }"
              role="radio"
              :aria-checked="payMethod === 'card'"
              @click="payMethod = 'card'"
            >
              <span class="pay-form__method-icon"><CreditCard class="w-5 h-5" /></span>
              <span>
                <strong>Carte bancaire</strong>
                <small>Visa / Mastercard</small>
              </span>
            </button>
          </div>

          <p class="pay-form__step">2 · Détails</p>
          <label class="pay-form__field">
            <span>Devise</span>
            <select v-model.number="deviseId">
              <option v-for="d in devises" :key="d.id" :value="d.id">
                {{ d.name || d.code }} ({{ d.code }})
              </option>
            </select>
          </label>

          <div v-if="payMethod === 'mobile'">
            <AppPhoneInput
              v-model="phone"
              label="Numéro Mobile Money"
              hint="C’est sur ce numéro que la demande de paiement arrivera"
              :error="phoneError"
              required
            />
          </div>

          <p v-if="formError" class="pay-form__error" role="alert">{{ formError }}</p>

          <button
            type="button"
            class="pay-btn pay-btn--primary pay-btn--block"
            :disabled="payLoading"
            @click="submitPayment"
          >
            <LoaderCircle v-if="payLoading" class="w-4 h-4 animate-spin" />
            <Lock v-else class="w-4 h-4" />
            {{
              payLoading
                ? 'Envoi…'
                : payMethod === 'card'
                  ? 'Continuer vers le paiement carte'
                  : `Payer ${offer.priceUsd ?? ''}\u00a0$`
            }}
          </button>
        </div>
      </main>
    </div>
  </div>
</template>

<style scoped>
.pay-page {
  min-height: 100dvh;
  background:
    radial-gradient(ellipse 80% 50% at 20% 0%, color-mix(in srgb, var(--color-brand) 12%, transparent), transparent 60%),
    #f1f5f9;
}

.pay-page__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: min(72rem, calc(100% - 2rem));
  margin: 0 auto;
  padding: 1.1rem 0;
}

.pay-page__abort {
  border: 0;
  background: transparent;
  color: var(--color-ink-muted);
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
}

.pay-page__abort:hover {
  color: var(--color-ink);
}

.pay-page__state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  min-height: 50vh;
  color: var(--color-ink-muted);
  text-align: center;
  padding: 2rem;
}

.pay-page__state--err {
  color: #b91c1c;
}

.pay-wait__card-link {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.75rem;
  margin: 0.25rem 0 0.5rem;
}

.pay-wait__hint {
  margin: 0;
  font-size: 0.85rem;
  color: var(--color-ink-muted);
  text-align: center;
}

.pay-wait__card-link .pay-btn {
  text-decoration: none;
}

.pay-page__link {
  color: var(--color-brand);
  font-weight: 600;
}

.pay-page__shell {
  display: grid;
  width: min(56rem, calc(100% - 1.5rem));
  margin: 0 auto 2.5rem;
  background: white;
  border-radius: 1.15rem;
  overflow: hidden;
  box-shadow:
    0 1px 0 rgb(15 23 42 / 0.04),
    0 28px 64px rgb(13 71 161 / 0.12);
}

.pay-page__shell--shimmer {
  min-height: 28rem;
}

@media (min-width: 860px) {
  .pay-page__shell {
    grid-template-columns: 0.95fr 1.15fr;
    min-height: 34rem;
  }
}

.pay-page__main--shimmer {
  padding: 1.75rem 1.5rem 2rem;
}

.pay-shimmer-methods {
  display: grid;
  gap: 0.75rem;
}

@media (min-width: 520px) {
  .pay-shimmer-methods {
    grid-template-columns: 1fr 1fr;
  }
}

.pay-shimmer--on-dark.skeleton-block,
.pay-page__summary--shimmer :deep(.skeleton-block) {
  background: linear-gradient(
    90deg,
    rgb(255 255 255 / 0.12) 0%,
    rgb(255 255 255 / 0.28) 50%,
    rgb(255 255 255 / 0.12) 100%
  );
  background-size: 200% 100%;
}

.pay-page__summary {
  padding: 1.75rem 1.5rem;
  background: linear-gradient(165deg, var(--color-brand-dark), #0d47a1 55%, #1565c0);
  color: white;
}

@media (min-width: 860px) {
  .pay-page__summary {
    padding: 2.25rem 1.85rem;
  }
}

.pay-page__eyebrow {
  margin: 0 0 0.4rem;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  opacity: 0.7;
}

.pay-page__title {
  margin: 0 0 1.4rem;
  font-size: clamp(1.35rem, 2.5vw, 1.75rem);
  font-weight: 750;
  letter-spacing: -0.03em;
  line-height: 1.2;
}

.pay-page__order {
  padding: 1.05rem 1.1rem;
  border-radius: 0.75rem;
  background: rgb(255 255 255 / 0.1);
  border: 1px solid rgb(255 255 255 / 0.14);
}

.pay-page__order-row {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
}

.pay-page__order-name {
  margin: 0;
  font-weight: 650;
}

.pay-page__order-meta {
  margin: 0.2rem 0 0;
  font-size: 0.78rem;
  opacity: 0.72;
}

.pay-page__order-price {
  margin: 0;
  font-weight: 700;
}

.pay-page__order-total {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-top: 0.9rem;
  padding-top: 0.85rem;
  border-top: 1px solid rgb(255 255 255 / 0.16);
  font-size: 0.8rem;
}

.pay-page__order-total strong {
  font-size: 1.35rem;
  font-weight: 800;
}

.pay-page__order-local {
  margin: 0.4rem 0 0;
  font-size: 0.75rem;
  opacity: 0.7;
  text-align: right;
}

.pay-page__trust {
  margin: 1.25rem 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 0.55rem;
  font-size: 0.78rem;
  opacity: 0.85;
}

.pay-page__trust li {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.pay-page__main {
  padding: 1.75rem 1.4rem 2rem;
}

@media (min-width: 860px) {
  .pay-page__main {
    padding: 2.25rem 2rem;
  }
}

.pay-form__step {
  margin: 0 0 0.7rem;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-faint);
}

.pay-form__methods {
  display: grid;
  gap: 0.6rem;
  margin-bottom: 1.4rem;
}

.pay-form__method {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.85rem;
  align-items: center;
  width: 100%;
  padding: 0.85rem 1rem;
  border: 1.5px solid var(--color-line);
  border-radius: 0.7rem;
  background: white;
  text-align: left;
  cursor: pointer;
}

.pay-form__method.is-on {
  border-color: var(--color-brand);
  background: color-mix(in srgb, var(--color-accent-light) 65%, white);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-brand) 12%, transparent);
}

.pay-form__method-icon {
  display: inline-flex;
  width: 2.4rem;
  height: 2.4rem;
  align-items: center;
  justify-content: center;
  border-radius: 0.45rem;
  background: color-mix(in srgb, var(--color-brand) 8%, white);
  color: var(--color-brand-dark);
}

.pay-form__method.is-on .pay-form__method-icon {
  background: var(--color-brand-dark);
  color: white;
}

.pay-form__method strong {
  display: block;
  font-size: 0.9rem;
  color: var(--color-ink);
}

.pay-form__method small {
  display: block;
  margin-top: 0.1rem;
  font-size: 0.75rem;
  color: var(--color-ink-muted);
}

.pay-form__field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin-bottom: 1rem;
  font-size: 0.75rem;
  font-weight: 650;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-ink-muted);
}

.pay-form__field select {
  min-height: 2.85rem;
  padding: 0.55rem 0.8rem;
  border: 1px solid var(--color-line);
  border-radius: 0.55rem;
  font-size: 0.9rem;
  font-weight: 500;
  letter-spacing: 0;
  text-transform: none;
  color: var(--color-ink);
  background: white;
}

.pay-form__note {
  margin: 0 0 1rem;
  padding: 0.85rem 1rem;
  border-radius: 0.55rem;
  background: #f8fafc;
  border: 1px solid var(--color-line);
  font-size: 0.84rem;
  line-height: 1.5;
  color: var(--color-ink-muted);
}

.pay-form__error {
  margin: 0.75rem 0 0;
  padding: 0.8rem 0.95rem;
  border-radius: 0.55rem;
  background: #fef2f2;
  border: 1px solid color-mix(in srgb, #b91c1c 22%, transparent);
  color: #b91c1c;
  font-size: 0.84rem;
}

.pay-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  min-height: 2.85rem;
  padding: 0.65rem 1.15rem;
  border-radius: 0.55rem;
  font-size: 0.9rem;
  font-weight: 650;
  cursor: pointer;
  border: 1px solid transparent;
}

.pay-btn--block {
  width: 100%;
  margin-top: 1.1rem;
}

.pay-btn--primary {
  background: var(--color-brand-dark);
  color: white;
}

.pay-btn--primary:hover:not(:disabled) {
  background: var(--color-brand);
}

.pay-btn--primary:disabled {
  opacity: 0.65;
  cursor: wait;
}

.pay-btn--ghost {
  background: white;
  border-color: var(--color-line);
  color: var(--color-ink);
}

.pay-btn--ghost:hover:not(:disabled) {
  background: #f8fafc;
}

.pay-wait {
  text-align: center;
  padding: 0.5rem 0;
}

.pay-wait__pulse {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 4.5rem;
  height: 4.5rem;
  margin-bottom: 1rem;
  border-radius: 1rem;
  background: color-mix(in srgb, var(--color-brand) 10%, white);
  color: var(--color-brand-dark);
  animation: pay-pulse 1.8s ease-in-out infinite;
}

@keyframes pay-pulse {
  0%,
  100% {
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--color-brand) 28%, transparent);
  }
  50% {
    box-shadow: 0 0 0 14px transparent;
  }
}

.pay-wait__title {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 750;
  color: var(--color-ink);
}

.pay-wait__lead {
  margin: 0.55rem auto 0;
  max-width: 26rem;
  font-size: 0.95rem;
  line-height: 1.55;
  color: var(--color-ink-muted);
}

.pay-wait__phone {
  margin: 0.85rem 0 0;
  font-size: 0.875rem;
  color: var(--color-ink);
}

.pay-wait__steps {
  margin: 1.35rem auto 0;
  padding: 0;
  list-style: none;
  max-width: 22rem;
  text-align: left;
  display: grid;
  gap: 0.55rem;
}

.pay-wait__steps li {
  position: relative;
  padding-left: 1.75rem;
  font-size: 0.84rem;
  line-height: 1.45;
  color: var(--color-ink-muted);
  counter-increment: step;
}

.pay-wait__steps li::before {
  content: counter(step);
  position: absolute;
  left: 0;
  top: 0.05rem;
  width: 1.25rem;
  height: 1.25rem;
  border-radius: 0.3rem;
  background: color-mix(in srgb, var(--color-brand) 10%, white);
  color: var(--color-brand-dark);
  font-size: 0.68rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.pay-wait__steps {
  counter-reset: step;
}

.pay-wait__bar {
  height: 4px;
  margin: 1.5rem auto 0;
  max-width: 16rem;
  border-radius: 999px;
  background: #e2e8f0;
  overflow: hidden;
}

.pay-wait__bar span {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, var(--color-brand-dark), var(--color-accent));
  transition: width 0.4s ease;
}

.pay-wait__meta {
  margin: 0.65rem 0 0;
  font-size: 0.75rem;
  color: var(--color-ink-faint);
}

.pay-wait__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.55rem;
  margin-top: 1.35rem;
}

.pay-result {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.55rem;
  padding: 1.5rem 0.5rem;
}

.pay-result__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 3.5rem;
  height: 3.5rem;
  margin-bottom: 0.35rem;
  border-radius: 0.85rem;
  background: color-mix(in srgb, #16a34a 14%, white);
  color: #15803d;
}

.pay-result__icon--ko {
  background: #fef2f2;
  color: #b91c1c;
}

.pay-result h2 {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 750;
}

.pay-result p {
  margin: 0;
  max-width: 26rem;
  font-size: 0.92rem;
  line-height: 1.55;
  color: var(--color-ink-muted);
}

.pay-result .pay-btn {
  margin-top: 0.85rem;
}
</style>
