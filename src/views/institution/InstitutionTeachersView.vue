<script setup lang="ts">
import { onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import { useInstitutionQueue } from '@/composables/useInstitutionQueue'
import { isApiEnabled } from '@/config/features'
import DashboardPage from '@/components/layout/DashboardPage.vue'
import DashboardSection from '@/components/layout/DashboardSection.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import { UserCheck } from '@lucide/vue'

const {
  etabId,
  etabLabel,
  canTeachers,
  loading,
  queueError,
  actingId,
  pendingTeachers,
  itemLabel,
  loadQueue,
  approveItem,
  rejectItem,
} = useInstitutionQueue()

onMounted(() => {
  void loadQueue()
})
</script>

<template>
  <DashboardPage>
    <div class="dashboard-stack">
      <DashboardSection spacing="loose" variant="intro">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p class="label-caps mb-2">{{ etabLabel }}</p>
            <h1 class="font-display text-3xl text-brand-dark tracking-tight flex items-center gap-2">
              <UserCheck class="w-8 h-8 text-accent" />
              Affiliations enseignants
            </h1>
            <p class="mt-2 text-sm text-ink-muted max-w-2xl">
              Validez ou refusez les enseignants qui se revendiquent de votre établissement.
            </p>
          </div>
          <AppButton
            v-if="isApiEnabled() && etabId > 0"
            size="sm"
            variant="outline"
            :loading="loading"
            @click="loadQueue"
          >
            Actualiser
          </AppButton>
        </div>
      </DashboardSection>

      <DashboardSection>
        <AppCard class="p-6 space-y-4">
          <p v-if="!canTeachers" class="text-sm text-ink-muted">
            Votre rôle ne permet pas de valider les enseignants.
            <RouterLink to="/institution" class="text-accent underline-offset-2 hover:underline">
              Retour au tableau de bord
            </RouterLink>
          </p>
          <p v-else-if="!isApiEnabled()" class="text-sm text-ink-muted">Mode API requis.</p>
          <p v-else-if="etabId <= 0" class="text-sm text-ink-muted">
            Aucun établissement associé à votre compte.
          </p>
          <p v-else-if="queueError" class="text-sm text-danger">{{ queueError }}</p>
          <p v-else-if="loading" class="text-sm text-ink-muted">Chargement…</p>
          <p v-else-if="!pendingTeachers.length" class="text-sm text-ink-muted">
            Aucune affiliation enseignant en attente.
          </p>
          <ul v-else class="divide-y divide-line">
            <li
              v-for="item in pendingTeachers"
              :key="item.id"
              class="py-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div class="min-w-0">
                <p class="font-medium text-ink">{{ itemLabel(item) }}</p>
                <AppBadge variant="muted" class="mt-1">En attente</AppBadge>
              </div>
              <div class="flex flex-wrap gap-2">
                <AppButton size="sm" :loading="actingId === item.id" @click="approveItem(item)">
                  Valider
                </AppButton>
                <AppButton
                  size="sm"
                  variant="outline"
                  :disabled="actingId === item.id"
                  @click="rejectItem(item)"
                >
                  Refuser
                </AppButton>
              </div>
            </li>
          </ul>
        </AppCard>
      </DashboardSection>
    </div>
  </DashboardPage>
</template>
