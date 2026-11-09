<script setup lang="ts">
import { computed, onMounted } from 'vue'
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
import { getInitials } from '@/utils/auth'
import DashboardPage from '@/components/layout/DashboardPage.vue'
import SettingsPageLayout from '@/components/settings/SettingsPageLayout.vue'
import SettingsGroup from '@/components/settings/SettingsGroup.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import {
  AlertCircle,
  Check,
  CreditCard,
  LoaderCircle,
  RefreshCw,
  Sparkles,
} from '@lucide/vue'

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
const user = computed(() => auth.currentUser)
const initials = computed(() => {
  const u = user.value
  if (!u) return '?'
  return getInitials(u.firstName, u.lastName)
})

const hasAnySub = computed(
  () => activeSubscriptions.value.length > 0 || subscriptions.value.length > 0 || premium.value,
)

const showInitialLoading = computed(
  () => loading.value && !history.value.length && !status.value,
)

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

onMounted(() => {
  if (apiMode.value) void sub.refresh()
})
</script>

<template>
  <DashboardPage>
    <SettingsPageLayout
      eyebrow="Compte"
      title="Abonnement"
      :description="
        user
          ? `Suivi de votre offre LawApp · ${user.firstName} ${user.lastName}`
          : 'Suivi de votre offre LawApp'
      "
      :initials="initials"
      :loading="false"
    >
      <div v-if="!apiMode" class="sub-banner">
        <AlertCircle class="w-4 h-4 shrink-0" />
        Abonnement disponible uniquement en mode API.
      </div>

      <template v-else>
        <div class="sub-toolbar">
          <AppButton size="sm" variant="outline" :disabled="loading" @click="sub.refresh()">
            <LoaderCircle v-if="loading" class="w-4 h-4 animate-spin" />
            <RefreshCw v-else class="w-4 h-4" />
            Actualiser
          </AppButton>
          <RouterLink to="/#tarifs">
            <AppButton size="sm">
              <Sparkles class="w-4 h-4" />
              Voir les tarifs
            </AppButton>
          </RouterLink>
        </div>

        <p v-if="error" class="sub-error" role="alert">
          <AlertCircle class="w-4 h-4 shrink-0" />
          {{ error }}
        </p>

        <div v-if="showInitialLoading" class="sub-loading">
          <LoaderCircle class="w-5 h-5 animate-spin" />
          Chargement de l’abonnement…
        </div>

        <SettingsGroup v-else title="Statut actuel">
          <div class="sub-status">
            <div class="sub-status__hero" :class="{ 'is-premium': premium }">
              <div class="sub-status__icon" aria-hidden="true">
                <Check v-if="premium || activeSubscriptions.length" class="w-5 h-5" />
                <CreditCard v-else class="w-5 h-5" />
              </div>
              <div class="min-w-0 flex-1">
                <p class="sub-status__label">
                  {{
                    premium || activeSubscriptions.length
                      ? 'Abonnement actif'
                      : 'Aucun abonnement actif'
                  }}
                </p>
                <p class="sub-status__hint">
                  {{
                    premium
                      ? 'Accès premium LawApp activé.'
                      : activeSubscriptions.length
                        ? `${activeSubscriptions.length} offre(s) en cours.`
                        : 'Souscrivez depuis la page Tarifs pour débloquer les fonctionnalités.'
                  }}
                </p>
              </div>
              <AppBadge :variant="premium || activeSubscriptions.length ? 'success' : 'muted'">
                {{ premium || activeSubscriptions.length ? 'Actif' : 'Inactif' }}
              </AppBadge>
            </div>

            <ul v-if="hasAnySub" class="sub-list">
              <li
                v-for="(s, i) in subscriptions.length ? subscriptions : activeSubscriptions"
                :key="s.id ?? i"
                class="sub-list__item"
              >
                <div class="min-w-0">
                  <p class="sub-list__title">
                    {{ s.offer?.name || s.offer?.code || 'Offre LawApp' }}
                  </p>
                  <p class="sub-list__meta">
                    {{ audienceLabel(s.audience || s.offer?.audience) }}
                    <template v-if="s.startsAt"> · du {{ formatPaymentDate(s.startsAt) }}</template>
                    <template v-if="s.endsAt"> au {{ formatPaymentDate(s.endsAt) }}</template>
                  </p>
                </div>
                <AppBadge
                  :variant="
                    s.active || interpretPaymentStatus(s.status) === 'success'
                      ? 'success'
                      : 'muted'
                  "
                >
                  {{ s.active ? 'Actif' : s.status || '-' }}
                </AppBadge>
              </li>
            </ul>

            <div v-if="lastPayment" class="sub-last">
              <p class="sub-last__label">Dernier paiement</p>
              <div class="sub-last__row">
                <span>
                  {{ lastPayment.amount || '-' }}
                  {{ lastPayment.devise || '' }}
                  <span v-if="lastPayment.reference" class="text-ink-faint">
                    · {{ lastPayment.reference }}
                  </span>
                </span>
                <AppBadge :variant="statusBadgeVariant(lastPayment.status)">
                  {{ paymentStatusLabel(lastPayment.status) }}
                </AppBadge>
              </div>
            </div>
          </div>
        </SettingsGroup>

        <SettingsGroup v-if="!showInitialLoading" title="Historique des paiements">
          <div v-if="!history.length && !loading" class="sub-empty">
            Aucun paiement enregistré pour le moment.
          </div>
          <ul v-else class="sub-history">
            <li
              v-for="(p, i) in history"
              :key="p.id ?? `${p.reference}-${i}`"
              class="sub-history__row"
            >
              <div class="min-w-0">
                <p class="sub-history__title">
                  {{
                    p.description || p.purpose || (p.offerId ? `Offre #${p.offerId}` : 'Paiement')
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
        </SettingsGroup>
      </template>
    </SettingsPageLayout>
  </DashboardPage>
</template>

<style scoped>
.sub-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  margin-bottom: 1rem;
}

.sub-banner,
.sub-error,
.sub-loading,
.sub-empty {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  padding: 0.85rem 1rem;
  border-radius: 0.55rem;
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

.sub-loading,
.sub-empty {
  color: var(--color-ink-muted);
  justify-content: center;
}

.sub-status__hero {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  padding: 1rem 1.05rem;
  border-radius: 0.65rem;
  background: color-mix(in srgb, var(--color-brand) 5%, white);
  border: 1px solid var(--color-line);
}

.sub-status__hero.is-premium {
  background: linear-gradient(
    135deg,
    color-mix(in srgb, var(--color-accent-light) 80%, white),
    white
  );
  border-color: color-mix(in srgb, var(--color-brand) 22%, var(--color-line));
}

.sub-status__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 0.5rem;
  background: var(--color-brand-dark);
  color: white;
  flex-shrink: 0;
}

.sub-status__label {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--color-ink);
}

.sub-status__hint {
  margin: 0.2rem 0 0;
  font-size: 0.8rem;
  color: var(--color-ink-muted);
  line-height: 1.4;
}

.sub-list {
  margin: 0.85rem 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 0.5rem;
}

.sub-list__item,
.sub-history__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  padding: 0.8rem 0.9rem;
  border: 1px solid var(--color-line);
  border-radius: 0.55rem;
  background: white;
}

.sub-list__title,
.sub-history__title {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 650;
  color: var(--color-ink);
}

.sub-list__meta,
.sub-history__meta {
  margin: 0.2rem 0 0;
  font-size: 0.75rem;
  color: var(--color-ink-muted);
}

.sub-last {
  margin-top: 0.9rem;
  padding-top: 0.85rem;
  border-top: 1px solid var(--color-line);
}

.sub-last__label {
  margin: 0 0 0.45rem;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-ink-faint);
}

.sub-last__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  font-size: 0.875rem;
  color: var(--color-ink);
}

.sub-history {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 0.5rem;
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

@media (max-width: 560px) {
  .sub-status__hero {
    flex-wrap: wrap;
  }

  .sub-history__row,
  .sub-list__item {
    flex-direction: column;
    align-items: flex-start;
  }

  .sub-history__right {
    align-items: flex-start;
    width: 100%;
    flex-direction: row;
    justify-content: space-between;
  }
}
</style>
