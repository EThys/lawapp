<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import { useDocumentStore } from '@/stores/documents'
import { useCategoryStore } from '@/stores/categories'
import { useAuthStore } from '@/stores/auth'
import { isApiEnabled } from '@/config/features'
import { canPublishContent } from '@/utils/platformAccess'
import { RESOURCE_KIND_LABELS } from '@/api/documents'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppSelect from '@/components/ui/AppSelect.vue'
import AppTextarea from '@/components/ui/AppTextarea.vue'
import { AlertCircle, ArrowLeft, BookPlus } from '@lucide/vue'
import { dismissKeyboard, missingFieldsMessage } from '@/utils/form'

const router = useRouter()
const docStore = useDocumentStore()
const categoryStore = useCategoryStore()
const auth = useAuthStore()

const title = ref('')
const description = ref('')
const typeDocument = ref('')
const resourceKind = ref('LIVRE')
const categoryId = ref('')
const fileBook = ref('')
const pdfFile = ref<File | null>(null)
const coverFile = ref<File | null>(null)
const backGroundImage = ref('')
const price = ref('')
const showPrice = ref(false)
const error = ref('')
const saving = ref(false)

const canPublish = computed(() => canPublishContent(auth.currentUser))

const typeOptions = computed(() =>
  docStore.typeDocuments
    .filter((t) => t.active !== false)
    .map((t) => ({
      value: String(t.id),
      label: t.titre?.trim() || `Type ${t.id}`,
    })),
)

const resourceKindOptions = computed(() =>
  Object.entries(RESOURCE_KIND_LABELS).map(([value, label]) => ({ value, label })),
)

const categoryOptions = computed(() =>
  categoryStore.activeCategories.map((c) => ({
    value: String(c.id),
    label: c.name?.trim() || `Catégorie ${c.id}`,
  })),
)

onMounted(() => {
  if (isApiEnabled()) {
    void docStore.fetchTypes()
    void categoryStore.syncCategories()
  }
})

function onPdfSelected(e: Event) {
  const input = e.target as HTMLInputElement
  pdfFile.value = input.files?.[0] ?? null
}

function onCoverSelected(e: Event) {
  const input = e.target as HTMLInputElement
  coverFile.value = input.files?.[0] ?? null
}

async function handleSubmit() {
  dismissKeyboard()
  error.value = ''
  if (!canPublish.value) {
    error.value = 'Seuls les partenaires et les administrateurs peuvent publier.'
    return
  }
  const missing: string[] = []
  if (!title.value.trim()) missing.push('Titre')
  if (!description.value.trim()) missing.push('Description')
  if (!pdfFile.value && !fileBook.value.trim()) missing.push('Fichier PDF ou lien')
  if (missing.length) {
    error.value = missingFieldsMessage(missing)
    return
  }

  saving.value = true
  const priceNum =
    showPrice.value && price.value.trim() !== '' ? Number(price.value) : undefined
  const result = await docStore.create({
    title: title.value,
    description: description.value,
    typeDocument: typeDocument.value ? Number(typeDocument.value) : undefined,
    resourceKind: resourceKind.value || undefined,
    fileBook: fileBook.value || undefined,
    backGroundImage: backGroundImage.value || undefined,
    price: Number.isFinite(priceNum as number) ? (priceNum as number) : null,
    is_view: showPrice.value,
    pdfFile: pdfFile.value ?? undefined,
    coverFile: coverFile.value ?? undefined,
    userId: auth.currentUser?.apiUserId,
  })

  if (!result.ok) {
    saving.value = false
    error.value = result.error
    return
  }

  if (categoryId.value) {
    await categoryStore.linkDocumentToCategory(result.document.id, Number(categoryId.value))
  }

  saving.value = false
  await router.push(`/documents/${result.document.id}`)
}
</script>

<template>
  <div class="min-h-screen bg-paper">
    <header class="border-b border-line bg-white">
      <div class="max-w-xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
        <RouterLink to="/documents" class="inline-flex items-center gap-2 text-sm text-ink-muted hover:text-ink">
          <ArrowLeft class="w-4 h-4" />
          Bibliothèque
        </RouterLink>
        <span class="font-display text-lg text-ink">Nouveau document</span>
        <span class="w-16" aria-hidden="true" />
      </div>
    </header>

    <main class="max-w-xl mx-auto px-4 py-8">
      <div v-if="!isApiEnabled()" class="p-4 border border-line bg-white text-sm text-ink-muted">
        Mode API requis pour publier un document.
      </div>

      <div
        v-else-if="!canPublish"
        class="p-4 border border-warning/30 bg-warning/5 text-sm text-ink space-y-2"
      >
        <p class="font-medium">Publication réservée</p>
        <p class="text-ink-muted">
          Seuls les partenaires et les administrateurs peuvent publier dans la bibliothèque.
        </p>
      </div>

      <form v-else class="space-y-4 border border-line bg-white p-5" novalidate @submit.prevent="handleSubmit">
        <AppInput v-model="title" label="Titre" required placeholder="Ex. Code civil annoté" />
        <AppTextarea
          v-model="description"
          label="Description"
          placeholder="Résumé du document…"
          :rows="3"
          required
        />
        <AppSelect
          v-if="typeOptions.length"
          v-model="typeDocument"
          label="Type de document"
          :options="typeOptions"
          placeholder="Choisir un type"
        />
        <AppSelect
          v-model="resourceKind"
          label="Genre (resourceKind)"
          :options="resourceKindOptions"
          placeholder="Choisir"
        />
        <AppSelect
          v-if="categoryOptions.length"
          v-model="categoryId"
          label="Catégorie"
          :options="categoryOptions"
          placeholder="Optionnel"
        />

        <div>
          <label class="block text-sm font-medium text-ink mb-1.5">Fichier PDF</label>
          <input type="file" accept="application/pdf,.pdf" @change="onPdfSelected" />
          <p class="mt-1 text-xs text-ink-faint">Recommandé : upload multipart vers l’API.</p>
        </div>
        <AppInput
          v-model="fileBook"
          label="Ou lien fichier (fileBook)"
          placeholder="URL déjà hébergée"
        />
        <div>
          <label class="block text-sm font-medium text-ink mb-1.5">Couverture (optionnel)</label>
          <input type="file" accept="image/*" @change="onCoverSelected" />
        </div>
        <AppInput
          v-model="backGroundImage"
          label="Ou URL couverture"
          placeholder="URL de l’image"
        />

        <label class="flex items-center gap-2 text-sm text-ink">
          <input v-model="showPrice" type="checkbox" class="rounded border-line" />
          Afficher le prix (`is_view`)
        </label>
        <AppInput
          v-if="showPrice"
          v-model="price"
          label="Prix (optionnel)"
          type="number"
          placeholder="15000"
        />

        <div v-if="error" class="flex items-start gap-2.5 p-3 bg-danger-bg border border-danger/20 text-sm text-danger">
          <AlertCircle class="w-4 h-4 flex-shrink-0 mt-0.5" />
          {{ error }}
        </div>

        <AppButton type="submit" class="w-full" :loading="saving || docStore.loading">
          <BookPlus class="w-4 h-4" />
          Publier le document
        </AppButton>
      </form>
    </main>
  </div>
</template>
