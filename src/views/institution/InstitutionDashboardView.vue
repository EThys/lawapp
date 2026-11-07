<script setup lang="ts">
import { onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { isSuperAdmin } from '@/utils/platformAccess'
import { INSTITUTION_ROLE_LABELS } from '@/types/platformRoles'
import { useInstitutionQueue } from '@/composables/useInstitutionQueue'
import { isApiEnabled } from '@/config/features'
import DashboardPage from '@/components/layout/DashboardPage.vue'
import DashboardSection from '@/components/layout/DashboardSection.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import { BookOpen, Building2, GraduationCap, UserCheck } from '@lucide/vue'

const auth = useAuthStore()
const {
  membership,
  etabId,
  etabLabel,
  canTeachers,
  canStudents,
  loading,
  queueError,
  actingId,
  pendingItems,
  pendingTeachers,
  pendingStudents,
  pendingEvaluations,
  itemKind,
  itemLabel,
  loadQueue,
  approveItem,
  rejectItem,
} = useInstitutionQueue()

function kindLabel(kind: ReturnType<typeof itemKind>): string {
  if (kind === 'teacher') return 'Affiliation enseignant'
  if (kind === 'student') return 'Parcours étudiant'
  if (kind === 'evaluation') return 'Publication d’évaluation'
  return 'Demande'
}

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
            <p class="label-caps mb-2">Administration établissement</p>
            <h1 class="font-display text-3xl text-brand-dark tracking-tight flex items-center gap-2">
              <Building2 class="w-8 h-8 text-accent" />
              {{ etabLabel }}
            </h1>
            <p v-if="membership" class="mt-2 text-sm text-ink-muted">
              Rôle :
              <AppBadge variant="brand" class="ml-1">
                {{ INSTITUTION_ROLE_LABELS[membership.role] }}
              </AppBadge>
            </p>
            <p v-else-if="isSuperAdmin(auth.currentUser)" class="mt-2 text-sm text-warning">
              Compte super admin sans rattachement établissement - nommez un manager depuis
              <RouterLink to="/admin/users" class="underline-offset-2 hover:underline">
                Admin → Utilisateurs
              </RouterLink>.
            </p>
            <p class="mt-3 text-sm text-ink-muted max-w-xl leading-relaxed">
              Vue d’ensemble des demandes en attente. Le menu latéral s’adapte à vos permissions.
            </p>
          </div>
          <AppButton
            v-if="isApiEnabled() && etabId > 0"
            variant="secondary"
            size="sm"
            :loading="loading"
            @click="loadQueue"
          >
            Actualiser
          </AppButton>
        </div>
      </DashboardSection>

      <DashboardSection>
        <div class="grid gap-5 md:grid-cols-3">
          <RouterLink
            v-if="canTeachers"
            to="/institution/enseignants"
            class="block focus-visible:outline-none"
          >
            <AppCard class="p-5 space-y-2 h-full hover:border-accent/40 transition">
              <div class="flex items-center gap-2 text-ink">
                <UserCheck class="w-5 h-5 text-accent" />
                <h2 class="font-semibold">Enseignants</h2>
              </div>
              <p class="text-3xl font-display text-ink">{{ pendingTeachers.length }}</p>
              <p class="text-xs text-ink-muted">Demandes d’affiliation</p>
            </AppCard>
          </RouterLink>
          <RouterLink
            v-if="canStudents"
            to="/institution/etudiants"
            class="block focus-visible:outline-none"
          >
            <AppCard class="p-5 space-y-2 h-full hover:border-accent/40 transition">
              <div class="flex items-center gap-2 text-ink">
                <GraduationCap class="w-5 h-5 text-accent" />
                <h2 class="font-semibold">Parcours étudiants</h2>
              </div>
              <p class="text-3xl font-display text-ink">{{ pendingStudents.length }}</p>
              <p class="text-xs text-ink-muted">Faculté · promotion</p>
            </AppCard>
          </RouterLink>
          <AppCard class="p-5 space-y-2">
            <div class="flex items-center gap-2 text-ink">
              <BookOpen class="w-5 h-5 text-accent" />
              <h2 class="font-semibold">Examens institution</h2>
            </div>
            <p class="text-3xl font-display text-ink">{{ pendingEvaluations.length }}</p>
            <p class="text-xs text-ink-muted">Publications à approuver</p>
          </AppCard>
        </div>
      </DashboardSection>

      <DashboardSection>
        <AppCard class="p-6 space-y-4">
          <h2 class="font-semibold text-ink">File d’attente</h2>
          <p v-if="!isApiEnabled()" class="text-sm text-ink-muted">
            Activez le mode API pour synchroniser les demandes.
          </p>
          <p v-else-if="etabId <= 0" class="text-sm text-ink-muted">
            Aucun établissement associé à votre compte.
          </p>
          <p v-else-if="queueError" class="text-sm text-danger">{{ queueError }}</p>
          <p v-else-if="loading" class="text-sm text-ink-muted">Chargement…</p>
          <p v-else-if="!pendingItems.length" class="text-sm text-ink-muted">
            Aucune demande en attente.
          </p>
          <ul
            v-else
            class="divide-y divide-line text-sm max-h-[min(60dvh,28rem)] overflow-y-auto overscroll-contain"
          >
            <li
              v-for="item in pendingItems"
              :key="`${itemKind(item)}-${item.id}`"
              class="py-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div class="min-w-0">
                <p class="font-medium text-ink">{{ itemLabel(item) }}</p>
                <p class="text-xs text-ink-muted">{{ kindLabel(itemKind(item)) }}</p>
              </div>
              <div
                v-if="
                  (itemKind(item) === 'teacher' && canTeachers) ||
                  (itemKind(item) === 'student' && canStudents)
                "
                class="flex flex-wrap gap-2"
              >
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
              <AppBadge v-else variant="muted">En attente</AppBadge>
            </li>
          </ul>
        </AppCard>
      </DashboardSection>
    </div>
  </DashboardPage>
</template>
