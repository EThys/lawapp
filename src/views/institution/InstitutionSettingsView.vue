<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import {
  canManageInstitutionReferentials,
  getPrimaryInstitutionMembership,
} from '@/utils/platformAccess'
import { INSTITUTION_ROLE_LABELS } from '@/types/platformRoles'
import {
  listMyManagedInstitutions,
  updateManagedInstitution,
  type ManagedInstitution,
} from '@/api/institutions'
import { isApiEnabled } from '@/config/features'
import { extractApiError } from '@/api/client'
import DashboardPage from '@/components/layout/DashboardPage.vue'
import DashboardSection from '@/components/layout/DashboardSection.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import { Building2 } from '@lucide/vue'
import { appToast } from '@/utils/toast'

const auth = useAuthStore()
const membership = computed(() => getPrimaryInstitutionMembership(auth.currentUser))
const etabId = computed(() => membership.value?.etablissementId ?? 0)
const canEdit = computed(
  () =>
    canManageInstitutionReferentials(auth.currentUser, etabId.value) ||
    membership.value?.role === 'institution_admin',
)

const loading = ref(false)
const saving = ref(false)
const error = ref('')
const managed = ref<ManagedInstitution | null>(null)
const name = ref('')
const partner = ref(true)

async function load() {
  if (!isApiEnabled() || etabId.value <= 0) return
  loading.value = true
  error.value = ''
  try {
    const list = await listMyManagedInstitutions()
    managed.value = list.find((e) => e.id === etabId.value) ?? list[0] ?? null
    if (managed.value) {
      name.value = String(managed.value.name ?? membership.value?.etablissementLabel ?? '')
      partner.value = managed.value.partner !== false
    } else {
      name.value = membership.value?.etablissementLabel ?? ''
    }
  } catch (e) {
    error.value = extractApiError(e)
  } finally {
    loading.value = false
  }
}

async function save() {
  if (etabId.value <= 0 || !canEdit.value) return
  saving.value = true
  try {
    await updateManagedInstitution(etabId.value, {
      name: name.value.trim() || undefined,
      partner: partner.value,
    })
    appToast.success('Établissement mis à jour.')
    await load()
  } catch (e) {
    appToast.error(extractApiError(e))
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  void load()
})
</script>

<template>
  <DashboardPage>
    <div class="dashboard-stack">
      <DashboardSection spacing="loose" variant="intro">
        <p class="label-caps mb-2">Administration établissement</p>
        <h1 class="font-display text-3xl text-brand-dark tracking-tight flex items-center gap-2">
          <Building2 class="w-8 h-8 text-accent" />
          Mon établissement
        </h1>
        <p v-if="membership" class="mt-2 text-sm text-ink-muted">
          Rôle :
          <AppBadge variant="brand" class="ml-1">
            {{ INSTITUTION_ROLE_LABELS[membership.role] }}
          </AppBadge>
        </p>
      </DashboardSection>

      <DashboardSection>
        <AppCard class="p-6 space-y-5">
          <p v-if="!canEdit" class="text-sm text-ink-muted">
            Votre rôle ne permet pas de modifier l’établissement.
          </p>
          <p v-else-if="!isApiEnabled()" class="text-sm text-ink-muted">Mode API requis.</p>
          <p v-else-if="etabId <= 0" class="text-sm text-ink-muted">
            Aucun établissement associé.
          </p>
          <p v-else-if="error" class="text-sm text-danger">{{ error }}</p>
          <p v-else-if="loading" class="text-sm text-ink-muted">Chargement…</p>
          <template v-else>
            <AppInput v-model="name" label="Nom affiché" placeholder="Nom de l’université" />
            <label class="flex items-center gap-2 text-sm cursor-pointer">
              <input v-model="partner" type="checkbox" class="rounded border-line" />
              Établissement partenaire (affiliations actives)
            </label>
            <p class="text-xs text-ink-muted">ID établissement : {{ etabId }}</p>
            <AppButton :loading="saving" @click="save">Enregistrer</AppButton>
          </template>
        </AppCard>
      </DashboardSection>
    </div>
  </DashboardPage>
</template>
