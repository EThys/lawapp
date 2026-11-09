import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  getPaymentHistory,
  getSubscriptionStatus,
  interpretPaymentStatus,
  type Paiement,
  type SubscriptionStatus,
  type SubscriptionView,
} from '@/api/payment'
import { isApiEnabled } from '@/config/features'
import { extractApiError } from '@/api/client'

export const useSubscriptionStore = defineStore('subscription', () => {
  const loading = ref(false)
  const error = ref('')
  const status = ref<SubscriptionStatus | null>(null)
  const history = ref<Paiement[]>([])

  const premium = computed(() => !!status.value?.premium)
  const subscriptions = computed(() => status.value?.subscriptions ?? [])
  const activeSubscriptions = computed(() =>
    subscriptions.value.filter((s) => s.active || interpretSubActive(s)),
  )
  const lastPayment = computed(() => status.value?.lastPayment ?? null)

  async function refresh(): Promise<void> {
    if (!isApiEnabled()) {
      status.value = null
      history.value = []
      error.value = ''
      return
    }
    loading.value = true
    error.value = ''
    try {
      const [st, hist] = await Promise.all([
        getSubscriptionStatus(),
        getPaymentHistory().catch(() => [] as Paiement[]),
      ])
      status.value = st
      history.value = sortPayments(hist.length ? hist : st.lastPayment ? [st.lastPayment] : [])
    } catch (e) {
      error.value = extractApiError(e)
      status.value = null
      history.value = []
    } finally {
      loading.value = false
    }
  }

  return {
    loading,
    error,
    status,
    history,
    premium,
    subscriptions,
    activeSubscriptions,
    lastPayment,
    refresh,
  }
})

function interpretSubActive(s: SubscriptionView): boolean {
  if (s.active === true) return true
  if (s.status && /active|actif|valid|ok/i.test(s.status)) return true
  if (s.endsAt) {
    const end = Date.parse(s.endsAt)
    if (Number.isFinite(end) && end >= Date.now()) return true
  }
  return false
}

function sortPayments(list: Paiement[]): Paiement[] {
  return [...list].sort((a, b) => {
    const da = Date.parse(a.dateUpdated || a.dateCreated || '') || 0
    const db = Date.parse(b.dateUpdated || b.dateCreated || '') || 0
    if (db !== da) return db - da
    return (b.id ?? 0) - (a.id ?? 0)
  })
}

export function paymentStatusLabel(status?: string | null): string {
  const outcome = interpretPaymentStatus(status)
  if (outcome === 'success') return 'Réussi'
  if (outcome === 'failed') return 'Échoué'
  if (outcome === 'pending') return 'En cours'
  return status?.trim() || '-'
}

export function formatPaymentDate(raw?: string | null): string {
  if (!raw?.trim()) return '-'
  const t = Date.parse(raw)
  if (!Number.isFinite(t)) return raw
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(t)
}
