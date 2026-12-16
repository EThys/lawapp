<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { isApiEnabled } from '@/config/features'
import DashboardPage from '@/components/layout/DashboardPage.vue'
import DashboardSection from '@/components/layout/DashboardSection.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import {
  Building2,
  ClipboardList,
  CreditCard,
  Tags,
  Users,
} from '@lucide/vue'

const router = useRouter()
const auth = useAuthStore()
const apiMode = computed(() => isApiEnabled())

const links = [
  {
    to: '/admin/users',
    title: 'Utilisateurs & rôles',
    desc: 'Certifier, récupérer, valider enseignants, nommer managers.',
    icon: Users,
  },
  {
    to: '/admin/institutions',
    title: 'Établissements',
    desc: 'Créer des universités et piloter partenaires / managers.',
    icon: Building2,
  },
  {
    to: '/admin/payments',
    title: 'Paiements',
    desc: 'Offres d’abonnement et devises.',
    icon: CreditCard,
  },
  {
    to: '/admin/catalog',
    title: 'Référentiels',
    desc: 'Matières, promotions, catégories globales.',
    icon: Tags,
  },
  {
    to: '/admin/evaluations',
    title: 'Évaluations',
    desc: 'Supervision des évaluations plateforme.',
    icon: ClipboardList,
  },
]

onMounted(async () => {
  if (!auth.isCertified) await router.replace('/account')
})
</script>

<template>
  <DashboardPage>
    <div class="dashboard-stack">
      <DashboardSection spacing="loose" variant="intro">
        <p class="label-caps mb-2">Super admin plateforme</p>
        <h1 class="font-display text-3xl text-brand-dark tracking-tight">Tableau de bord</h1>
        <p class="mt-2 text-sm text-ink-muted leading-relaxed max-w-2xl">
          Pilotage global LawApp50. Les managers d’université utilisent
          <RouterLink to="/institution" class="text-accent underline-offset-2 hover:underline">
            /institution
          </RouterLink>
          selon leur rôle établissement.
        </p>
        <div class="mt-3 flex flex-wrap gap-2">
          <AppBadge variant="success">Compte certifié</AppBadge>
          <AppBadge v-if="!apiMode" variant="muted">Mode API off</AppBadge>
        </div>
      </DashboardSection>

      <DashboardSection>
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <RouterLink
            v-for="item in links"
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
            </AppCard>
          </RouterLink>
        </div>
      </DashboardSection>
    </div>
  </DashboardPage>
</template>
