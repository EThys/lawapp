<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { isApiEnabled } from '@/config/features'
import AppButton from '@/components/ui/AppButton.vue'
import AppSelect from '@/components/ui/AppSelect.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import { useAuthStore } from '@/stores/auth'
import type { InstitutionAffiliation } from '@/types/auth'
import { affiliationStatusLabel } from '@/utils/institutionAffiliation'
import { useReferentielCatalog } from '@/composables/useReferentielCatalog'
import { isEtablissementKeySelectable } from '@/utils/referentielOptions'
import { ArrowLeft, ArrowRight, Building2, Check } from '@lucide/vue'
import { appToast } from '@/utils/toast'

const props = defineProps<{
  /** Établissement déjà choisi sur le profil enseignant (évite une 2e liste). */
  profileEtablissementId?: string
  profileEtablissementLabel?: string
}>()

const auth = useAuthStore()
const { catalog, etablissementOptions, ensureBaseCatalog, getFlags } = useReferentielCatalog()

const step = ref(1)
const useProfileEtab = ref(true)
const institutionKey = ref('')
const saving = ref(false)
const catalogReady = ref(!isApiEnabled())

const affiliation = computed((): InstitutionAffiliation | undefined =>
  auth.currentUser?.teacherInstitutionAffiliation,
)

const profileLabel = computed(
  () =>
    props.profileEtablissementLabel?.trim() ||
    etablissementOptions.value.find((o) => o.value === props.profileEtablissementId)?.label ||
    '',
)

const canUseProfileEtab = computed(
  () => !!props.profileEtablissementId && !!profileLabel.value && !affiliation.value,
)

const steps = computed(() => {
  if (canUseProfileEtab.value) {
    return [
      { id: 1, label: 'Établissement' },
      { id: 2, label: 'Confirmer' },
    ]
  }
  return [
    { id: 1, label: 'Choisir' },
    { id: 2, label: 'Confirmer' },
  ]
})

const selectedLabel = computed(() => {
  if (canUseProfileEtab.value && useProfileEtab.value) return profileLabel.value
  return (
    etablissementOptions.value.find((o) => o.value === institutionKey.value)?.label ??
    institutionKey.value
  )
})

const selectedKey = computed(() => {
  if (canUseProfileEtab.value && useProfileEtab.value) return props.profileEtablissementId || ''
  return institutionKey.value
})

watch(
  () => props.profileEtablissementId,
  (id) => {
    if (id) institutionKey.value = id
  },
)

onMounted(async () => {
  if (props.profileEtablissementId) {
    institutionKey.value = props.profileEtablissementId
    useProfileEtab.value = true
  }
  if (!isApiEnabled()) {
    catalogReady.value = true
    return
  }
  await ensureBaseCatalog()
  catalogReady.value = true
})

function canGoNext(): boolean {
  return !!selectedKey.value
}

function nextStep() {
  if (!canGoNext()) {
    appToast.warning('Choisissez une université.')
    return
  }
  if (step.value < 2) step.value += 1
}

function prevStep() {
  if (step.value > 1) step.value -= 1
}

async function submitRequest() {
  const key = selectedKey.value
  const label = selectedLabel.value
  if (!key) {
    appToast.warning('Choisissez une université.')
    return
  }
  if (isApiEnabled() && !isEtablissementKeySelectable(key, catalog.etablissements, getFlags)) {
    appToast.warning('Cet établissement n’est pas disponible.')
    return
  }
  saving.value = true
  const result = await auth.requestTeacherInstitutionAffiliation(key, label)
  saving.value = false
  if (!result.ok) {
    appToast.error(result.error)
    return
  }
  appToast.success('Demande d’affiliation envoyée.')
  step.value = 1
  institutionKey.value = ''
}
</script>

<template>
  <article class="aff-steps">
    <header class="aff-steps__head">
      <div>
        <p class="aff-steps__kicker">Affiliation</p>
        <h2 class="aff-steps__title">Validation établissement</h2>
        <p class="aff-steps__desc">
          Demandez votre affiliation. L’administration pourra confirmer ou refuser.
        </p>
      </div>
      <Building2 class="aff-steps__icon" aria-hidden="true" />
    </header>

    <div v-if="affiliation" class="aff-steps__status">
      <div class="aff-steps__status-row">
        <span class="aff-steps__status-main">{{ affiliation.institutionLabel }}</span>
        <AppBadge :variant="affiliation.status === 'verified' ? 'success' : 'warning'">
          {{ affiliationStatusLabel(affiliation.status) }}
        </AppBadge>
      </div>
    </div>

    <template v-else>
      <ol class="aff-steps__rail aff-steps__rail--2" aria-label="Étapes">
        <li
          v-for="item in steps"
          :key="item.id"
          class="aff-steps__rail-item"
          :class="{
            'is-active': step === item.id,
            'is-done': step > item.id,
          }"
        >
          <span class="aff-steps__rail-num" aria-hidden="true">
            <Check v-if="step > item.id" class="w-3.5 h-3.5" />
            <template v-else>{{ item.id }}</template>
          </span>
          <span class="aff-steps__rail-label">{{ item.label }}</span>
        </li>
      </ol>

      <div class="aff-steps__panel">
        <div v-show="step === 1" class="aff-steps__body space-y-4">
          <template v-if="canUseProfileEtab">
            <label class="aff-steps__choice" :class="{ 'is-on': useProfileEtab }">
              <input v-model="useProfileEtab" type="radio" :value="true" class="sr-only" />
              <span class="aff-steps__choice-title">Établissement du profil</span>
              <span class="aff-steps__choice-desc">{{ profileLabel }}</span>
            </label>
            <label class="aff-steps__choice" :class="{ 'is-on': !useProfileEtab }">
              <input v-model="useProfileEtab" type="radio" :value="false" class="sr-only" />
              <span class="aff-steps__choice-title">Autre établissement</span>
              <span class="aff-steps__choice-desc">Choisir dans la liste</span>
            </label>
            <AppSelect
              v-if="!useProfileEtab"
              v-model="institutionKey"
              label="Établissement"
              :options="etablissementOptions"
              placeholder="Choisir…"
              :disabled="!catalogReady"
            />
          </template>
          <AppSelect
            v-else
            v-model="institutionKey"
            label="Établissement"
            :options="etablissementOptions"
            placeholder="Choisir…"
            :disabled="!catalogReady"
          />
        </div>

        <div v-show="step === 2" class="aff-steps__body">
          <dl class="aff-steps__summary">
            <div>
              <dt>Établissement</dt>
              <dd>{{ selectedLabel || '—' }}</dd>
            </div>
          </dl>
          <p class="aff-steps__desc mt-3">
            Une demande sera envoyée à l’administration de cet établissement.
          </p>
        </div>
      </div>

      <div class="aff-steps__nav">
        <AppButton type="button" variant="outline" :disabled="step === 1" @click="prevStep">
          <ArrowLeft class="w-4 h-4" />
          Retour
        </AppButton>
        <AppButton
          v-if="step < 2"
          type="button"
          :disabled="!catalogReady"
          @click="nextStep"
        >
          Continuer
          <ArrowRight class="w-4 h-4" />
        </AppButton>
        <AppButton
          v-else
          type="button"
          :loading="saving"
          :disabled="!catalogReady"
          @click="submitRequest"
        >
          <Check class="w-4 h-4" />
          Envoyer la demande
        </AppButton>
      </div>
    </template>
  </article>
</template>

<style scoped>
.aff-steps {
  padding: 1.15rem 1rem 1.2rem;
  border: 1px solid color-mix(in srgb, var(--color-brand-dark) 12%, transparent);
  background: #fff;
  box-shadow: 0 12px 32px rgb(13 47 92 / 0.04);
}

@media (min-width: 640px) {
  .aff-steps {
    padding: 1.25rem 1.2rem 1.3rem;
  }
}

.aff-steps__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.aff-steps__kicker {
  margin: 0 0 0.25rem;
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--color-brand-dark) 45%, transparent);
}

.aff-steps__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.05rem;
  font-weight: 650;
  letter-spacing: -0.02em;
  color: var(--color-brand-dark);
}

.aff-steps__desc {
  margin: 0.4rem 0 0;
  font-size: 0.875rem;
  line-height: 1.55;
  color: var(--color-ink-muted);
}

.aff-steps__icon {
  width: 1.15rem;
  height: 1.15rem;
  flex-shrink: 0;
  color: var(--color-brand);
}

.aff-steps__status {
  padding: 0.9rem;
  border: 1px solid color-mix(in srgb, var(--color-brand-dark) 10%, transparent);
  background: #f7faff;
}

.aff-steps__status-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.aff-steps__status-main {
  font-size: 0.9rem;
  font-weight: 650;
  color: var(--color-brand-dark);
}

.aff-steps__rail {
  display: grid;
  gap: 0.35rem;
  margin: 0 0 1rem;
  padding: 0;
  list-style: none;
}

.aff-steps__rail--2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.aff-steps__rail-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  text-align: center;
}

.aff-steps__rail-num {
  display: grid;
  place-items: center;
  width: 1.65rem;
  height: 1.65rem;
  border: 1px solid color-mix(in srgb, var(--color-brand-dark) 16%, transparent);
  background: #fff;
  color: var(--color-ink-muted);
  font-size: 0.72rem;
  font-weight: 700;
}

.aff-steps__rail-item.is-active .aff-steps__rail-num,
.aff-steps__rail-item.is-done .aff-steps__rail-num {
  border-color: var(--color-brand);
  background: var(--color-brand);
  color: #fff;
}

.aff-steps__rail-label {
  font-size: 0.62rem;
  font-weight: 650;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  color: var(--color-ink-muted);
}

.aff-steps__rail-item.is-active .aff-steps__rail-label {
  color: var(--color-brand-dark);
}

.aff-steps__panel {
  min-height: 4.5rem;
}

.aff-steps__choice {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.85rem 0.95rem;
  border: 1px solid color-mix(in srgb, var(--color-brand-dark) 12%, transparent);
  background: #fbfcfe;
  cursor: pointer;
}

.aff-steps__choice.is-on {
  border-color: color-mix(in srgb, var(--color-brand) 40%, transparent);
  background: #f7faff;
}

.aff-steps__choice-title {
  font-size: 0.9rem;
  font-weight: 650;
  color: var(--color-brand-dark);
}

.aff-steps__choice-desc {
  font-size: 0.8rem;
  color: var(--color-ink-muted);
  overflow-wrap: anywhere;
}

.aff-steps__summary {
  margin: 0;
  display: grid;
  gap: 0.65rem;
}

.aff-steps__summary > div {
  display: grid;
  gap: 0.2rem;
  padding-bottom: 0.65rem;
  border-bottom: 1px solid color-mix(in srgb, var(--color-brand-dark) 8%, transparent);
}

.aff-steps__summary dt {
  margin: 0;
  font-size: 0.7rem;
  font-weight: 650;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-ink-muted);
}

.aff-steps__summary dd {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--color-brand-dark);
  overflow-wrap: anywhere;
}

.aff-steps__nav {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  margin-top: 1.1rem;
}

.aff-steps__nav :deep(button) {
  flex: 1 1 auto;
  min-width: 0;
  justify-content: center;
}

@media (min-width: 480px) {
  .aff-steps__nav :deep(button) {
    flex: 0 1 auto;
  }
}
</style>
