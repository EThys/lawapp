<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { isApiEnabled } from '@/config/features'
import AppButton from '@/components/ui/AppButton.vue'
import AppSelect from '@/components/ui/AppSelect.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppStepper from '@/components/ui/AppStepper.vue'
import { useAuthStore } from '@/stores/auth'
import { affiliationStatusLabel } from '@/utils/institutionAffiliation'
import { useReferentielCatalog } from '@/composables/useReferentielCatalog'
import {
  isEtablissementKeySelectable,
  parseNumericReferentielId,
} from '@/utils/referentielOptions'
import { ChevronLeft, ChevronRight, Check, GraduationCap } from '@lucide/vue'
import { appToast } from '@/utils/toast'

const auth = useAuthStore()
const {
  catalog,
  etablissementOptions,
  promotionOptions,
  facultyOptionsFor,
  ensureBaseCatalog,
  ensureFaculties,
  defaultSelectableEtablissementId,
  getFlags,
} = useReferentielCatalog()

const step = ref(0)
const steps = ['Université', 'Faculté', 'Niveau', 'Confirmer']
const institutionKey = ref('')
const facultyId = ref('')
const promotionId = ref('')
const classroomLabel = ref('')
const saving = ref(false)
const catalogReady = ref(!isApiEnabled())

const facultyOptions = computed(() => {
  const etabId = parseNumericReferentielId(institutionKey.value)
  return facultyOptionsFor(etabId)
})

const academic = computed(() => auth.currentUser?.studentAcademicAffiliation)

const stepHint = computed(() => {
  if (step.value === 0) return 'Choisissez votre université.'
  if (step.value === 1) return 'Puis votre faculté.'
  if (step.value === 2) return 'Niveau / promotion (classe optionnelle).'
  return 'Vérifiez puis enregistrez.'
})

watch(institutionKey, async (key) => {
  facultyId.value = ''
  const etabId = parseNumericReferentielId(key)
  if (etabId != null) await ensureFaculties(etabId)
})

onMounted(async () => {
  if (!isApiEnabled()) {
    catalogReady.value = true
    return
  }
  await ensureBaseCatalog()
  if (!institutionKey.value) {
    institutionKey.value = defaultSelectableEtablissementId()
  }
  const etabId = parseNumericReferentielId(institutionKey.value)
  if (etabId != null) await ensureFaculties(etabId)
  catalogReady.value = true
})

function labelFor(options: { value: string; label: string }[], value: string): string {
  return options.find((o) => o.value === value)?.label ?? value
}

const institutionLabel = computed(() => labelFor(etablissementOptions.value, institutionKey.value))
const facultyLabel = computed(() => labelFor(facultyOptions.value, facultyId.value))
const promotionLabel = computed(() => labelFor(promotionOptions.value, promotionId.value))

function canGoNext(): boolean {
  if (step.value === 0) return !!institutionKey.value
  if (step.value === 1) return !!facultyId.value
  if (step.value === 2) return !!promotionId.value
  return true
}

function nextStep() {
  if (!canGoNext()) {
    if (step.value === 0) appToast.warning('Choisissez une université.')
    else if (step.value === 1) appToast.warning('Choisissez une faculté.')
    else if (step.value === 2) appToast.warning('Choisissez un niveau.')
    return
  }
  if (step.value < steps.length - 1) step.value += 1
}

function prevStep() {
  if (step.value > 0) step.value -= 1
}

async function submitRequest() {
  if (!institutionKey.value || !facultyId.value || !promotionId.value) {
    appToast.warning('Choisissez université, faculté et niveau.')
    return
  }
  if (
    isApiEnabled() &&
    !isEtablissementKeySelectable(institutionKey.value, catalog.etablissements, getFlags)
  ) {
    appToast.warning('Cet établissement n’est pas disponible pour l’inscription.')
    return
  }

  const facultyIdNum = parseNumericReferentielId(facultyId.value)
  const promotionIdNum = parseNumericReferentielId(promotionId.value)

  saving.value = true
  const result = await auth.requestStudentAcademicAffiliation({
    institutionKey: institutionKey.value,
    institutionLabel: institutionLabel.value,
    faculty: facultyLabel.value,
    promotion: promotionLabel.value,
    facultyId: facultyIdNum ?? undefined,
    promotionId: promotionIdNum ?? undefined,
    classroomLabel: classroomLabel.value || undefined,
  })
  saving.value = false
  if (!result.ok) {
    appToast.error(result.error)
    return
  }
  appToast.success('Parcours enregistré.')
  step.value = 0
  institutionKey.value = defaultSelectableEtablissementId()
  facultyId.value = ''
  promotionId.value = ''
  classroomLabel.value = ''
}
</script>

<template>
  <article class="aff-steps">
    <header class="aff-steps__head">
      <div>
        <p class="aff-steps__kicker">Parcours</p>
        <h2 class="aff-steps__title">Validation académique</h2>
        <p class="aff-steps__desc">
          <template v-if="academic">Université, faculté et niveau : pour voir vos examens sans code.</template>
          <template v-else>Étape {{ step + 1 }} sur {{ steps.length }} · {{ stepHint }}</template>
        </p>
      </div>
      <GraduationCap class="aff-steps__icon" aria-hidden="true" />
    </header>

    <div v-if="academic" class="aff-steps__status">
      <div class="aff-steps__status-row">
        <span class="aff-steps__status-main">{{ academic.faculty }} · {{ academic.promotion }}</span>
        <AppBadge :variant="academic.status === 'verified' ? 'success' : 'warning'">
          {{ affiliationStatusLabel(academic.status) }}
        </AppBadge>
      </div>
      <p class="aff-steps__status-sub">{{ academic.institutionLabel }}</p>
    </div>

    <template v-else>
      <AppStepper :steps="steps" :current="step" />

      <p
        v-if="isApiEnabled() && catalogReady && !etablissementOptions.length"
        class="aff-steps__desc"
      >
        Aucun établissement disponible. Contactez l’administrateur.
      </p>

      <Transition name="step" mode="out-in">
        <div v-if="step === 0" key="0" class="aff-steps__body">
          <AppSelect
            v-model="institutionKey"
            label="Université"
            :options="etablissementOptions"
            placeholder="Choisir…"
            :disabled="!catalogReady"
          />
        </div>

        <div v-else-if="step === 1" key="1" class="aff-steps__body">
          <AppSelect
            v-model="facultyId"
            label="Faculté"
            :options="facultyOptions"
            placeholder="Choisir…"
            :disabled="!institutionKey || !catalogReady"
          />
        </div>

        <div v-else-if="step === 2" key="2" class="aff-steps__body space-y-4">
          <AppSelect
            v-model="promotionId"
            label="Niveau"
            :options="promotionOptions"
            placeholder="Choisir…"
            :disabled="!catalogReady"
          />
          <AppInput v-model="classroomLabel" label="Classe (facultatif)" placeholder="Groupe A" />
        </div>

        <div v-else key="3" class="aff-steps__body">
          <dl class="aff-steps__summary">
            <div>
              <dt>Université</dt>
              <dd>{{ institutionLabel || '—' }}</dd>
            </div>
            <div>
              <dt>Faculté</dt>
              <dd>{{ facultyLabel || '—' }}</dd>
            </div>
            <div>
              <dt>Niveau</dt>
              <dd>{{ promotionLabel || '—' }}</dd>
            </div>
            <div v-if="classroomLabel.trim()">
              <dt>Classe</dt>
              <dd>{{ classroomLabel }}</dd>
            </div>
          </dl>
        </div>
      </Transition>

      <div class="flex gap-3 mt-8">
        <AppButton
          v-if="step > 0"
          type="button"
          variant="outline"
          class="flex-1"
          @click="prevStep"
        >
          <ChevronLeft class="w-4 h-4" />
          Retour
        </AppButton>
        <AppButton
          v-if="step < steps.length - 1"
          type="button"
          class="flex-1"
          :disabled="!catalogReady"
          @click="nextStep"
        >
          Continuer
          <ChevronRight class="w-4 h-4" />
        </AppButton>
        <AppButton
          v-else
          type="button"
          class="flex-1"
          :loading="saving"
          :disabled="!catalogReady"
          @click="submitRequest"
        >
          <Check class="w-4 h-4" />
          Enregistrer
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

.aff-steps__status-sub {
  margin: 0.35rem 0 0;
  font-size: 0.8rem;
  color: var(--color-ink-muted);
}

.aff-steps__body {
  padding-top: 0.15rem;
  min-height: 5.5rem;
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

</style>
