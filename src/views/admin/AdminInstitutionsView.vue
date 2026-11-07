<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useCatalogStore } from '@/stores/catalog'
import { usePlatformGovernanceStore } from '@/stores/platformGovernance'
import { isApiEnabled } from '@/config/features'
import { assignInstitutionManager } from '@/api/institutions'
import { extractApiError } from '@/api/client'
import { useServerShimmer } from '@/composables/useServerShimmer'
import DashboardPage from '@/components/layout/DashboardPage.vue'
import DashboardSection from '@/components/layout/DashboardSection.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppShimmerList from '@/components/loading/AppShimmerList.vue'
import { AlertCircle, Building2, Plus } from '@lucide/vue'
import { appToast } from '@/utils/toast'
import { missingFieldsMessage } from '@/utils/form'

const router = useRouter()
const auth = useAuthStore()
const catalog = useCatalogStore()
const governance = usePlatformGovernanceStore()
const apiMode = computed(() => isApiEnabled())
const { showShimmer } = useServerShimmer(computed(() => catalog.loading))

const newName = ref('')
const creating = ref(false)
const managerUserId = ref('')
const managerEtabId = ref('')
const managerLoading = ref(false)
const managerError = ref('')

onMounted(async () => {
  if (!auth.isCertified) {
    await router.replace('/account')
    return
  }
  if (apiMode.value) await catalog.syncAll()
})

async function handleCreate() {
  if (!newName.value.trim()) {
    appToast.warning(missingFieldsMessage(['Nom']))
    return
  }
  creating.value = true
  const result = await catalog.addEtablissement(newName.value)
  creating.value = false
  if (!result.ok) {
    appToast.error(result.error)
    return
  }
  appToast.success(`Établissement « ${result.item.name} » créé.`)
  newName.value = ''
}

async function handleAssignManager() {
  managerError.value = ''
  const userId = Number(managerUserId.value)
  const etablissementId = Number(managerEtabId.value)
  if (!Number.isFinite(userId) || userId <= 0 || !Number.isFinite(etablissementId) || etablissementId <= 0) {
    managerError.value = 'Indiquez un userId et un etablissementId valides.'
    return
  }
  managerLoading.value = true
  try {
    await assignInstitutionManager({ userId, etablissementId })
    appToast.success('Gestionnaire rattaché.')
    managerUserId.value = ''
    managerEtabId.value = ''
  } catch (e) {
    managerError.value = extractApiError(e)
  } finally {
    managerLoading.value = false
  }
}
</script>

<template>
  <DashboardPage>
    <div class="dashboard-stack">
      <DashboardSection spacing="loose" variant="intro">
        <p class="label-caps mb-2">Super admin</p>
        <h1 class="font-display text-3xl text-brand-dark tracking-tight flex items-center gap-2">
          <Building2 class="w-8 h-8 text-accent" />
          Établissements
        </h1>
        <p class="mt-2 text-sm text-ink-muted max-w-2xl">
          Créer des universités, piloter la visibilité publique / partenaire, nommer des managers.
        </p>
      </DashboardSection>

      <p v-if="!apiMode" class="text-sm text-ink-muted">Mode API requis.</p>

      <template v-else>
        <DashboardSection>
          <AppCard class="p-6 space-y-4">
            <h2 class="font-semibold text-ink">Nouvel établissement</h2>
            <div class="flex flex-col sm:flex-row gap-3">
              <AppInput
                v-model="newName"
                label="Nom"
                placeholder="Université de Kinshasa"
                class="flex-1"
                @keyup.enter="handleCreate"
              />
              <AppButton class="sm:self-end" :loading="creating" @click="handleCreate">
                <Plus class="w-4 h-4" />
                Créer
              </AppButton>
            </div>
          </AppCard>
        </DashboardSection>

        <DashboardSection>
          <AppCard class="p-6 space-y-4">
            <h2 class="font-semibold text-ink">Nommer un manager</h2>
            <div class="grid gap-3 sm:grid-cols-2">
              <AppInput v-model="managerUserId" label="ID utilisateur" type="number" />
              <AppInput v-model="managerEtabId" label="ID établissement" type="number" />
            </div>
            <div v-if="managerError" class="flex gap-2 p-3 bg-danger-bg text-sm text-danger">
              <AlertCircle class="w-4 h-4 shrink-0" /> {{ managerError }}
            </div>
            <AppButton :loading="managerLoading" @click="handleAssignManager">Assigner</AppButton>
          </AppCard>
        </DashboardSection>

        <DashboardSection>
          <AppCard class="p-6 space-y-4">
            <h2 class="font-semibold text-ink">Référentiel</h2>
            <AppShimmerList v-if="showShimmer" variant="row" :count="5" />
            <ul v-else-if="catalog.etablissements.length" class="divide-y divide-line border border-line">
              <li
                v-for="e in catalog.etablissements"
                :key="e.id"
                class="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p class="text-sm font-medium text-ink">{{ e.name || `Établissement #${e.id}` }}</p>
                  <p class="text-xs text-ink-faint">id {{ e.id }}</p>
                </div>
                <div class="flex flex-wrap items-center gap-3 text-xs">
                  <label class="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      class="rounded border-line"
                      :checked="governance.getFlags(e.id).publiclyListed"
                      @change="
                        governance.setPubliclyListed(
                          e.id,
                          ($event.target as HTMLInputElement).checked,
                        )
                      "
                    />
                    Public
                  </label>
                  <label class="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      class="rounded border-line"
                      :checked="governance.getFlags(e.id).partnerEnabled"
                      @change="
                        governance.setPartnerEnabled(
                          e.id,
                          ($event.target as HTMLInputElement).checked,
                        )
                      "
                    />
                    Partenaire
                  </label>
                  <AppBadge :variant="e.active === false ? 'muted' : 'success'">
                    {{ e.active === false ? 'Inactif' : 'Actif' }}
                  </AppBadge>
                </div>
              </li>
            </ul>
            <p v-else class="text-sm text-ink-muted">Aucun établissement.</p>
          </AppCard>
        </DashboardSection>
      </template>
    </div>
  </DashboardPage>
</template>
