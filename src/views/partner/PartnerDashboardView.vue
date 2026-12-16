<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { canPublishContent } from '@/utils/platformAccess'
import DashboardPage from '@/components/layout/DashboardPage.vue'
import DashboardSection from '@/components/layout/DashboardSection.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import {
  BookOpen,
  GraduationCap,
  Library,
  PenLine,
  Sparkles,
  ArrowRight,
} from '@lucide/vue'

const router = useRouter()
const auth = useAuthStore()

const canPublish = computed(() => canPublishContent(auth.currentUser))

onMounted(async () => {
  if (!canPublish.value) {
    await router.replace(auth.homePath())
  }
})

const quickActions = [
  {
    to: '/discover',
    title: 'Droit Ludique',
    desc: 'Publier une capsule sur le fil.',
    icon: Sparkles,
  },
  {
    to: '/documents',
    title: 'Bibliothèque',
    desc: 'Parcourir et gérer les documents.',
    icon: Library,
  },
  {
    to: '/documents/create',
    title: 'Nouveau document',
    desc: 'Ajouter un fichier à la bibliothèque.',
    icon: PenLine,
  },
]
</script>

<template>
  <DashboardPage>
    <DashboardSection spacing="loose" variant="intro">
      <div class="min-w-0">
        <p class="label-caps mb-2">Espace partenaire</p>
        <h1 class="font-display text-2xl sm:text-3xl text-brand-dark tracking-tight break-words">
          Bonjour, {{ auth.currentUser?.firstName }}
        </h1>
        <p class="mt-2 text-sm text-ink-muted leading-relaxed max-w-2xl">
          Publiez des capsules et des documents. Vos espaces enseignant / étudiant restent
          accessibles depuis le menu.
        </p>
        <div class="mt-3 flex flex-wrap gap-2">
          <AppBadge variant="brand">Partenaire</AppBadge>
          <AppBadge v-if="auth.hasTeacherQuality" variant="muted">Enseignant</AppBadge>
          <AppBadge v-if="auth.hasStudentQuality" variant="muted">Étudiant</AppBadge>
        </div>
      </div>

      <div class="mt-5 flex flex-wrap gap-2">
        <AppButton to="/discover">
          <Sparkles class="w-4 h-4" />
          Publier une capsule
        </AppButton>
        <AppButton variant="outline" to="/documents/create">
          <PenLine class="w-4 h-4" />
          Nouveau document
        </AppButton>
      </div>
    </DashboardSection>

    <DashboardSection title="Accès rapide">
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <RouterLink
          v-for="item in quickActions"
          :key="item.to"
          :to="item.to"
          class="group block focus-visible:outline-none"
        >
          <AppCard class="p-5 h-full transition group-hover:border-accent/40">
            <div class="flex items-center gap-2 text-ink">
              <component :is="item.icon" class="w-5 h-5 text-accent" />
              <h2 class="font-semibold">{{ item.title }}</h2>
            </div>
            <p class="mt-2 text-sm text-ink-muted leading-relaxed">{{ item.desc }}</p>
            <p class="mt-3 inline-flex items-center gap-1 text-xs font-medium text-accent">
              Ouvrir
              <ArrowRight class="w-3.5 h-3.5" />
            </p>
          </AppCard>
        </RouterLink>
      </div>
    </DashboardSection>

    <DashboardSection
      v-if="auth.hasTeacherQuality || auth.hasStudentQuality"
      title="Autres espaces"
    >
      <div class="flex flex-wrap gap-3">
        <AppButton v-if="auth.hasTeacherQuality" variant="outline" to="/teacher">
          <GraduationCap class="w-4 h-4" />
          Espace enseignant
        </AppButton>
        <AppButton v-if="auth.hasStudentQuality" variant="outline" to="/student">
          <BookOpen class="w-4 h-4" />
          Espace étudiant
        </AppButton>
      </div>
    </DashboardSection>
  </DashboardPage>
</template>
