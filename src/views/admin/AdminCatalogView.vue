<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useCategoryStore } from '@/stores/categories'
import { useDocumentStore } from '@/stores/documents'
import { isApiEnabled } from '@/config/features'
import { useServerShimmer } from '@/composables/useServerShimmer'
import DashboardPage from '@/components/layout/DashboardPage.vue'
import DashboardSection from '@/components/layout/DashboardSection.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppSelect from '@/components/ui/AppSelect.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppShimmerList from '@/components/loading/AppShimmerList.vue'
import AdminCatalogPanel from '@/components/admin/AdminCatalogPanel.vue'
import { AlertCircle, Link2, Plus, Tags } from '@lucide/vue'
import { dismissKeyboard, missingFieldsMessage } from '@/utils/form'
import { appToast } from '@/utils/toast'

const router = useRouter()
const auth = useAuthStore()
const categoryStore = useCategoryStore()
const docStore = useDocumentStore()
const apiMode = computed(() => isApiEnabled())
const { showShimmer: categoriesShimmer } = useServerShimmer(computed(() => categoryStore.loading))

const newCategoryName = ref('')
const createCategoryError = ref('')
const creatingCategory = ref(false)

const linkDocumentId = ref('')
const linkCategoryId = ref('')
const linkError = ref('')
const linking = ref(false)

const categoryOptions = computed(() =>
  categoryStore.activeCategories.map((c) => ({
    value: String(c.id),
    label: c.name?.trim() || `Catégorie ${c.id}`,
  })),
)

const documentOptions = computed(() =>
  docStore.documents.map((d) => ({
    value: String(d.id),
    label: d.title?.trim() || `Document #${d.id}`,
  })),
)

onMounted(async () => {
  if (!auth.isCertified) {
    await router.replace('/account')
    return
  }
  if (!apiMode.value) return
  await Promise.all([
    categoryStore.syncCategories(),
    categoryStore.syncCategorieContenus(),
    categoryStore.syncDocumentCategories(),
    docStore.fetchList(),
  ])
})

async function handleCreateCategory() {
  dismissKeyboard()
  createCategoryError.value = ''
  if (!newCategoryName.value.trim()) {
    createCategoryError.value = missingFieldsMessage(['Nom'])
    appToast.warning(createCategoryError.value)
    return
  }
  creatingCategory.value = true
  const result = await categoryStore.createCategory(newCategoryName.value)
  creatingCategory.value = false
  if (!result.ok) {
    createCategoryError.value = result.error
    appToast.error(result.error)
    return
  }
  appToast.success(`Catégorie « ${result.category.name} » créée.`)
  newCategoryName.value = ''
}

async function handleLinkDocument() {
  linkError.value = ''
  const documentId = Number(linkDocumentId.value)
  const categoryId = Number(linkCategoryId.value)
  if (!documentId || !categoryId) {
    linkError.value = 'Choisissez un document et une catégorie.'
    appToast.warning(linkError.value)
    return
  }
  linking.value = true
  const result = await categoryStore.linkDocumentToCategory(documentId, categoryId)
  linking.value = false
  if (!result.ok) {
    linkError.value = result.error
    appToast.error(result.error)
    return
  }
  appToast.success('Document lié à la catégorie.')
}
</script>

<template>
  <DashboardPage>
    <div class="dashboard-stack">
      <DashboardSection spacing="loose" variant="intro">
        <p class="label-caps mb-2">Super admin</p>
        <h1 class="font-display text-3xl text-brand-dark tracking-tight flex items-center gap-2">
          <Tags class="w-8 h-8 text-accent" />
          Référentiels
        </h1>
        <p class="mt-2 text-sm text-ink-muted max-w-2xl">
          Matières, promotions, établissements, devises et catégories globales.
        </p>
      </DashboardSection>

      <p v-if="!apiMode" class="text-sm text-ink-muted">Mode API requis.</p>

      <template v-else>
        <AdminCatalogPanel />

        <DashboardSection>
          <AppCard class="p-6 space-y-5">
            <div class="flex items-center gap-2">
              <Tags class="w-5 h-5 text-accent" />
              <h2 class="font-semibold text-ink">Catégories</h2>
            </div>
            <div class="flex flex-col sm:flex-row gap-3">
              <AppInput
                v-model="newCategoryName"
                label="Nom"
                placeholder="Droit civil"
                class="flex-1"
                @keyup.enter="handleCreateCategory"
              />
              <AppButton class="sm:self-end" :loading="creatingCategory" @click="handleCreateCategory">
                <Plus class="w-4 h-4" />
                Créer
              </AppButton>
            </div>
            <div v-if="createCategoryError" class="flex items-start gap-2 text-sm text-danger">
              <AlertCircle class="w-4 h-4 flex-shrink-0 mt-0.5" />
              {{ createCategoryError }}
            </div>
            <AppShimmerList v-if="categoriesShimmer" variant="row" :count="4" />
            <ul v-else-if="categoryStore.categories.length" class="divide-y divide-line border border-line">
              <li
                v-for="cat in categoryStore.categories"
                :key="cat.id"
                class="px-4 py-3 flex items-center justify-between gap-3"
              >
                <div>
                  <p class="text-sm font-medium text-ink">{{ cat.name || `Catégorie #${cat.id}` }}</p>
                  <p class="text-xs text-ink-faint">id {{ cat.id }}</p>
                </div>
                <AppBadge :variant="cat.active === false ? 'muted' : 'success'">
                  {{ cat.active === false ? 'Inactive' : 'Active' }}
                </AppBadge>
              </li>
            </ul>
            <p v-else class="text-sm text-ink-muted">Aucune catégorie.</p>
          </AppCard>
        </DashboardSection>

        <DashboardSection>
          <AppCard class="p-6 space-y-5">
            <div class="flex items-center gap-2">
              <Link2 class="w-5 h-5 text-accent" />
              <h2 class="font-semibold text-ink">Lier document ↔ catégorie</h2>
            </div>
            <AppSelect
              v-model="linkDocumentId"
              label="Document"
              :options="documentOptions"
              placeholder="Choisir…"
            />
            <AppSelect
              v-model="linkCategoryId"
              label="Catégorie"
              :options="categoryOptions"
              placeholder="Choisir…"
            />
            <AppButton :loading="linking" @click="handleLinkDocument">Lier</AppButton>
            <div v-if="linkError" class="text-sm text-danger">{{ linkError }}</div>
          </AppCard>
        </DashboardSection>
      </template>
    </div>
  </DashboardPage>
</template>
