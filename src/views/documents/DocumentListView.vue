<script setup lang="ts">
import { onMounted, computed, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useDocumentStore } from '@/stores/documents'
import { useAuthStore } from '@/stores/auth'
import { isApiEnabled } from '@/config/features'
import { canPublishContent } from '@/utils/platformAccess'
import { RESOURCE_KIND_LABELS } from '@/api/documents'
import type { DocumentEntity } from '@/api/types'
import { useServerShimmer } from '@/composables/useServerShimmer'
import AppShimmerList from '@/components/loading/AppShimmerList.vue'
import AppButton from '@/components/ui/AppButton.vue'
import {
  BookOpen,
  Search,
  Plus,
  RefreshCw,
  Library,
  LogIn,
  LayoutGrid,
  List,
  ExternalLink,
  Eye,
} from '@lucide/vue'
import { formatDate } from '@/utils/helpers'

const router = useRouter()
const docStore = useDocumentStore()
const auth = useAuthStore()
const { showShimmer } = useServerShimmer(computed(() => docStore.loading))
const refreshing = ref(false)
const resourceKind = ref('')
const query = ref('')
const viewMode = ref<'grid' | 'list'>('grid')
const canPublish = computed(() => canPublishContent(auth.currentUser))

const resourceKindOptions = computed(() => [
  { value: '', label: 'Tout' },
  ...Object.entries(RESOURCE_KIND_LABELS).map(([value, label]) => ({ value, label })),
])

const filteredDocs = computed(() => {
  const q = query.value.trim().toLowerCase()
  let list = docStore.activeDocuments
  if (!q) return list
  return list.filter((d) => {
    const hay = `${d.title ?? ''} ${d.description ?? ''} ${kindLabel(d.resourceKind) ?? ''}`.toLowerCase()
    return hay.includes(q)
  })
})

function typeLabel(typeId?: number) {
  if (typeId == null) return null
  return docStore.typeDocuments.find((t) => t.id === typeId)?.titre ?? `Type ${typeId}`
}

function kindLabel(kind?: string) {
  if (!kind) return null
  return RESOURCE_KIND_LABELS[kind] ?? kind
}

function priceLabel(doc: DocumentEntity) {
  if (doc.price == null) return null
  if (doc.price === 0) return 'Gratuit'
  return `${doc.price}`
}

function coverTone(id: number) {
  const tones = [
    'linear-gradient(155deg, #0a2f6b 0%, #1565c0 55%, #42a5f5 100%)',
    'linear-gradient(155deg, #0f172a 0%, #1e3a5f 50%, #334155 100%)',
    'linear-gradient(155deg, #0d47a1 0%, #1976d2 60%, #64b5f6 100%)',
    'linear-gradient(155deg, #1e293b 0%, #0f766e 70%, #2dd4bf 100%)',
    'linear-gradient(155deg, #172554 0%, #1d4ed8 55%, #93c5fd 100%)',
  ]
  return tones[Math.abs(id) % tones.length]
}

async function load() {
  if (!isApiEnabled() || !auth.isAuthenticated) return
  await Promise.all([
    docStore.fetchList(resourceKind.value || undefined),
    docStore.fetchTypes(),
  ])
}

watch(resourceKind, () => {
  void load()
})

async function refresh() {
  refreshing.value = true
  try {
    await load()
  } finally {
    refreshing.value = false
  }
}

function openInBrowser(doc: DocumentEntity, event?: Event) {
  event?.preventDefault()
  event?.stopPropagation()
  if (doc.fileBook) {
    window.open(doc.fileBook, '_blank', 'noopener,noreferrer')
    return
  }
  void router.push(`/documents/${doc.id}?view=1`)
}

function goToReader(doc: DocumentEntity, event?: Event) {
  event?.preventDefault()
  event?.stopPropagation()
  void router.push(`/documents/${doc.id}?view=1`)
}

onMounted(() => {
  void load()
})
</script>

<template>
  <div class="lib">
    <div class="lib__ambient" aria-hidden="true" />

    <header class="lib-top">
      <div class="lib-top__row">
        <div class="lib-brand">
          <div class="lib-brand__icon" aria-hidden="true">
            <Library class="w-5 h-5" />
          </div>
          <div>
            <h1 class="lib-brand__title">Bibliothèque</h1>
            <p class="lib-brand__sub">Ressources pour préparer et réussir</p>
          </div>
        </div>

        <div class="lib-top__actions">
          <button
            type="button"
            class="lib-icon-btn"
            :disabled="refreshing || docStore.loading"
            aria-label="Actualiser"
            @click="refresh"
          >
            <RefreshCw class="w-4 h-4" :class="{ 'lib-spin': refreshing || docStore.loading }" />
          </button>
          <RouterLink v-if="auth.isAuthenticated && canPublish" to="/documents/create" class="lib-publish">
            <Plus class="w-4 h-4" />
            Publier
          </RouterLink>
        </div>
      </div>

      <div v-if="auth.isAuthenticated && isApiEnabled()" class="lib-search">
        <Search class="lib-search__icon" aria-hidden="true" />
        <input
          v-model="query"
          type="search"
          class="lib-search__input"
          placeholder="Rechercher un livre, une note, un examen…"
          autocomplete="off"
        />
      </div>
    </header>

    <main class="lib-main">
      <div v-if="!isApiEnabled()" class="lib-state">
        Mode API désactivé. Activez <code>VITE_USE_API=true</code>.
      </div>

      <div v-else-if="!auth.isAuthenticated" class="lib-state lib-state--panel">
        <div class="lib-state__glyph">
          <Library class="w-8 h-8" />
        </div>
        <h2 class="lib-state__title">Connectez-vous pour accéder à la bibliothèque</h2>
        <p class="lib-state__text">Vos livres, notes et examens blancs sont synchronisés avec votre compte.</p>
        <RouterLink to="/login?redirect=/documents">
          <AppButton>
            <LogIn class="w-4 h-4" />
            Se connecter
          </AppButton>
        </RouterLink>
      </div>

      <template v-else>
        <div class="lib-toolbar">
          <div class="lib-chips" role="tablist" aria-label="Filtres">
            <button
              v-for="opt in resourceKindOptions"
              :key="opt.value"
              type="button"
              class="lib-chip"
              :class="{ 'lib-chip--on': resourceKind === opt.value }"
              role="tab"
              :aria-selected="resourceKind === opt.value"
              @click="resourceKind = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>

          <div class="lib-toolbar__right">
            <span class="lib-count">{{ filteredDocs.length }} ressource{{ filteredDocs.length > 1 ? 's' : '' }}</span>
            <div class="lib-view" role="group" aria-label="Mode d’affichage">
              <button
                type="button"
                class="lib-view__btn"
                :class="{ 'lib-view__btn--on': viewMode === 'grid' }"
                aria-label="Grille"
                @click="viewMode = 'grid'"
              >
                <LayoutGrid class="w-4 h-4" />
              </button>
              <button
                type="button"
                class="lib-view__btn"
                :class="{ 'lib-view__btn--on': viewMode === 'list' }"
                aria-label="Liste"
                @click="viewMode = 'list'"
              >
                <List class="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <AppShimmerList v-if="showShimmer && !docStore.documents.length" variant="row" :count="8" />

        <div v-else-if="docStore.error && !docStore.documents.length" class="lib-state lib-state--panel">
          <p>{{ docStore.error }}</p>
          <AppButton size="sm" variant="outline" @click="refresh">Réessayer</AppButton>
        </div>

        <div v-else-if="filteredDocs.length === 0" class="lib-state lib-state--panel">
          <BookOpen class="w-10 h-10 opacity-35" />
          <h2 class="lib-state__title">Aucun document</h2>
          <p class="lib-state__text">
            {{ query ? 'Aucun résultat pour cette recherche.' : 'Rien pour ce filtre pour le moment.' }}
          </p>
          <RouterLink v-if="canPublish && !query" to="/documents/create">
            <AppButton>
              <Plus class="w-4 h-4" />
              Publier un document
            </AppButton>
          </RouterLink>
        </div>

        <ul v-else-if="viewMode === 'grid'" class="lib-grid">
          <li v-for="doc in filteredDocs" :key="doc.id" class="lib-tile">
            <RouterLink :to="`/documents/${doc.id}`" class="lib-tile__link">
              <div class="lib-cover" :style="{ background: coverTone(doc.id) }">
                <img
                  v-if="doc.backGroundImage"
                  :src="doc.backGroundImage"
                  :alt="doc.title || ''"
                  class="lib-cover__img"
                  loading="lazy"
                />
                <div v-else class="lib-cover__fallback">
                  <span class="lib-cover__letter">{{ (doc.title || 'D').charAt(0).toUpperCase() }}</span>
                  <span class="lib-cover__kind">{{ kindLabel(doc.resourceKind) || typeLabel(doc.typeDocument) || 'Document' }}</span>
                </div>
                <div class="lib-cover__shade" />
              </div>
              <div class="lib-tile__meta">
                <h2 class="lib-tile__title">{{ doc.title || `Document #${doc.id}` }}</h2>
                <p class="lib-tile__kind">{{ kindLabel(doc.resourceKind) || typeLabel(doc.typeDocument) || 'Ressource' }}</p>
                <p v-if="priceLabel(doc)" class="lib-tile__price">{{ priceLabel(doc) }}</p>
              </div>
            </RouterLink>
            <div class="lib-tile__actions">
              <button type="button" class="lib-action" @click="goToReader(doc, $event)">
                <Eye class="w-3.5 h-3.5" />
                Lire
              </button>
              <button
                v-if="doc.fileBook"
                type="button"
                class="lib-action lib-action--ghost"
                @click="openInBrowser(doc, $event)"
              >
                <ExternalLink class="w-3.5 h-3.5" />
                Navigateur
              </button>
            </div>
          </li>
        </ul>

        <ul v-else class="lib-rows">
          <li v-for="doc in filteredDocs" :key="doc.id">
            <RouterLink :to="`/documents/${doc.id}`" class="lib-row">
              <div class="lib-row__thumb" :style="{ background: coverTone(doc.id) }">
                <img
                  v-if="doc.backGroundImage"
                  :src="doc.backGroundImage"
                  alt=""
                  loading="lazy"
                />
                <BookOpen v-else class="w-5 h-5 text-white/90" />
              </div>
              <div class="lib-row__body">
                <h2 class="lib-row__title">{{ doc.title || `Document #${doc.id}` }}</h2>
                <p class="lib-row__desc">
                  {{ doc.description || kindLabel(doc.resourceKind) || typeLabel(doc.typeDocument) || 'Document' }}
                </p>
                <div class="lib-row__meta">
                  <span v-if="kindLabel(doc.resourceKind)">{{ kindLabel(doc.resourceKind) }}</span>
                  <span v-if="doc.datePublication">{{ formatDate(doc.datePublication) }}</span>
                  <span v-if="priceLabel(doc)" class="lib-row__price">{{ priceLabel(doc) }}</span>
                </div>
              </div>
              <div class="lib-row__cta" @click.stop.prevent>
                <button type="button" class="lib-action" @click="goToReader(doc)">
                  <Eye class="w-3.5 h-3.5" />
                  Lire
                </button>
                <button
                  v-if="doc.fileBook"
                  type="button"
                  class="lib-action lib-action--ghost"
                  @click="openInBrowser(doc)"
                >
                  <ExternalLink class="w-3.5 h-3.5" />
                </button>
              </div>
            </RouterLink>
          </li>
        </ul>
      </template>
    </main>
  </div>
</template>

<style scoped>
.lib {
  --lib-ink: #0b1220;
  --lib-muted: #5b6b7c;
  --lib-faint: #94a3b8;
  --lib-line: rgba(15, 23, 42, 0.08);
  --lib-surface: #ffffff;
  --lib-bg: #f4f7fb;
  --lib-brand: #0d47a1;
  --lib-brand-soft: #e8f1fc;
  position: relative;
  min-height: calc(100svh - 8.5rem);
  background: var(--lib-bg);
  color: var(--lib-ink);
  overflow-x: clip;
}

.lib__ambient {
  pointer-events: none;
  position: absolute;
  inset: 0 0 auto;
  height: 28rem;
  background:
    radial-gradient(ellipse 80% 60% at 10% -10%, rgba(13, 71, 161, 0.16), transparent 55%),
    radial-gradient(ellipse 50% 40% at 90% 0%, rgba(25, 118, 210, 0.12), transparent 50%);
}

.lib-top {
  position: relative;
  z-index: 1;
  max-width: 72rem;
  margin: 0 auto;
  padding: 1.5rem 1.25rem 0.5rem;
}

.lib-top__row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.lib-brand {
  display: flex;
  align-items: center;
  gap: 0.85rem;
}

.lib-brand__icon {
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 0.9rem;
  display: grid;
  place-items: center;
  color: #fff;
  background: linear-gradient(145deg, #0a2f6b, #1976d2);
  box-shadow: 0 12px 28px -16px rgba(13, 71, 161, 0.8);
}

.lib-brand__title {
  font-family: var(--font-display);
  font-size: clamp(1.65rem, 3vw, 2.15rem);
  font-weight: 750;
  letter-spacing: -0.035em;
  line-height: 1.1;
}

.lib-brand__sub {
  margin-top: 0.2rem;
  font-size: 0.875rem;
  color: var(--lib-muted);
}

.lib-top__actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.lib-icon-btn {
  width: 2.4rem;
  height: 2.4rem;
  border-radius: 0.75rem;
  border: 1px solid var(--lib-line);
  background: var(--lib-surface);
  color: var(--lib-muted);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.lib-icon-btn:hover:not(:disabled) {
  color: var(--lib-ink);
  background: #fff;
}

.lib-icon-btn:disabled {
  opacity: 0.55;
  cursor: default;
}

.lib-spin {
  animation: lib-spin 0.8s linear infinite;
}

@keyframes lib-spin {
  to {
    transform: rotate(360deg);
  }
}

.lib-publish {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  height: 2.4rem;
  padding: 0 0.95rem;
  border-radius: 0.75rem;
  background: var(--lib-brand);
  color: #fff;
  font-size: 0.875rem;
  font-weight: 600;
  text-decoration: none;
  box-shadow: 0 10px 24px -14px rgba(13, 71, 161, 0.9);
  transition: transform 0.2s ease, background 0.2s ease;
}

.lib-publish:hover {
  background: #0a2f6b;
  transform: translateY(-1px);
}

.lib-search {
  position: relative;
  margin-top: 1.25rem;
}

.lib-search__icon {
  position: absolute;
  left: 1rem;
  top: 50%;
  width: 1.05rem;
  height: 1.05rem;
  transform: translateY(-50%);
  color: var(--lib-faint);
  pointer-events: none;
}

.lib-search__input {
  width: 100%;
  height: 3rem;
  padding: 0 1rem 0 2.75rem;
  border-radius: 1rem;
  border: 1px solid var(--lib-line);
  background: color-mix(in srgb, var(--lib-surface) 88%, white);
  backdrop-filter: blur(10px);
  font-size: 0.95rem;
  color: var(--lib-ink);
  outline: none;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.7) inset;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.lib-search__input::placeholder {
  color: var(--lib-faint);
}

.lib-search__input:focus {
  border-color: color-mix(in srgb, var(--lib-brand) 45%, var(--lib-line));
  box-shadow: 0 0 0 4px rgba(13, 71, 161, 0.12);
}

.lib-main {
  position: relative;
  z-index: 1;
  max-width: 72rem;
  margin: 0 auto;
  padding: 1.25rem 1.25rem 3.5rem;
}

.lib-toolbar {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  margin-bottom: 1.35rem;
}

@media (min-width: 900px) {
  .lib-toolbar {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.lib-chips {
  display: flex;
  flex-wrap: nowrap;
  gap: 0.45rem;
  overflow-x: auto;
  padding-bottom: 0.15rem;
  scrollbar-width: none;
}

.lib-chips::-webkit-scrollbar {
  display: none;
}

.lib-chip {
  flex: 0 0 auto;
  height: 2rem;
  padding: 0 0.9rem;
  border-radius: 999px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--lib-muted);
  font-size: 0.8125rem;
  font-weight: 550;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease, border-color 0.2s ease;
}

.lib-chip:hover {
  background: rgba(15, 23, 42, 0.04);
  color: var(--lib-ink);
}

.lib-chip--on {
  background: var(--lib-ink);
  color: #fff;
}

.lib-toolbar__right {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.lib-count {
  font-size: 0.8125rem;
  color: var(--lib-muted);
  white-space: nowrap;
}

.lib-view {
  display: inline-flex;
  padding: 0.2rem;
  border-radius: 0.7rem;
  background: rgba(15, 23, 42, 0.05);
}

.lib-view__btn {
  width: 2rem;
  height: 2rem;
  border: 0;
  border-radius: 0.55rem;
  background: transparent;
  color: var(--lib-muted);
  display: grid;
  place-items: center;
  cursor: pointer;
}

.lib-view__btn--on {
  background: var(--lib-surface);
  color: var(--lib-ink);
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
}

.lib-grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 1.35rem 1rem;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

@media (min-width: 640px) {
  .lib-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (min-width: 900px) {
  .lib-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 1.6rem 1.15rem;
  }
}

@media (min-width: 1200px) {
  .lib-grid {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
}

.lib-tile {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  animation: lib-rise 0.45s ease both;
}

.lib-tile:nth-child(2) {
  animation-delay: 0.04s;
}
.lib-tile:nth-child(3) {
  animation-delay: 0.08s;
}
.lib-tile:nth-child(4) {
  animation-delay: 0.12s;
}
.lib-tile:nth-child(5) {
  animation-delay: 0.16s;
}

@keyframes lib-rise {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.lib-tile__link {
  text-decoration: none;
  color: inherit;
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}

.lib-cover {
  position: relative;
  aspect-ratio: 2 / 3;
  border-radius: 0.85rem;
  overflow: hidden;
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 0.12) inset,
    0 18px 36px -22px rgba(15, 23, 42, 0.55);
  transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.35s ease;
  transform-origin: center bottom;
}

.lib-tile__link:hover .lib-cover {
  transform: translateY(-6px) scale(1.02);
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 0.14) inset,
    0 28px 48px -24px rgba(15, 23, 42, 0.65);
}

.lib-cover__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.lib-cover__fallback {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 1rem 0.9rem;
  color: #fff;
}

.lib-cover__letter {
  font-family: var(--font-display);
  font-size: clamp(2.2rem, 6vw, 3rem);
  font-weight: 750;
  letter-spacing: -0.04em;
  line-height: 1;
  opacity: 0.95;
}

.lib-cover__kind {
  font-size: 0.68rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.8;
  font-weight: 600;
}

.lib-cover__shade {
  position: absolute;
  inset: auto 0 0;
  height: 35%;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.28), transparent);
  pointer-events: none;
}

.lib-tile__meta {
  padding: 0 0.15rem;
}

.lib-tile__title {
  font-size: 0.92rem;
  font-weight: 650;
  letter-spacing: -0.015em;
  line-height: 1.3;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.lib-tile__kind {
  margin-top: 0.2rem;
  font-size: 0.75rem;
  color: var(--lib-muted);
}

.lib-tile__price {
  margin-top: 0.25rem;
  font-size: 0.75rem;
  font-weight: 650;
  color: var(--lib-brand);
}

.lib-tile__actions {
  display: flex;
  gap: 0.35rem;
  padding: 0 0.1rem;
}

.lib-action {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  height: 1.85rem;
  padding: 0 0.65rem;
  border-radius: 999px;
  border: 0;
  background: var(--lib-brand-soft);
  color: var(--lib-brand);
  font-size: 0.72rem;
  font-weight: 650;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.lib-action:hover {
  background: var(--lib-brand);
  color: #fff;
}

.lib-action--ghost {
  background: transparent;
  border: 1px solid var(--lib-line);
  color: var(--lib-muted);
}

.lib-action--ghost:hover {
  background: rgba(15, 23, 42, 0.04);
  color: var(--lib-ink);
}

.lib-rows {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.lib-row {
  display: grid;
  grid-template-columns: 3.25rem 1fr;
  gap: 0.85rem;
  align-items: center;
  padding: 0.75rem;
  border-radius: 1rem;
  background: var(--lib-surface);
  border: 1px solid var(--lib-line);
  text-decoration: none;
  color: inherit;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
}

@media (min-width: 720px) {
  .lib-row {
    grid-template-columns: 3.5rem 1fr auto;
  }
}

.lib-row:hover {
  border-color: color-mix(in srgb, var(--lib-brand) 28%, var(--lib-line));
  box-shadow: 0 14px 30px -24px rgba(13, 71, 161, 0.45);
  transform: translateY(-1px);
}

.lib-row__thumb {
  width: 3.25rem;
  height: 4.35rem;
  border-radius: 0.55rem;
  overflow: hidden;
  display: grid;
  place-items: center;
  box-shadow: 0 8px 18px -14px rgba(15, 23, 42, 0.7);
}

.lib-row__thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.lib-row__title {
  font-size: 0.95rem;
  font-weight: 650;
  letter-spacing: -0.015em;
}

.lib-row__desc {
  margin-top: 0.15rem;
  font-size: 0.8rem;
  color: var(--lib-muted);
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.lib-row__meta {
  margin-top: 0.35rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  font-size: 0.72rem;
  color: var(--lib-faint);
}

.lib-row__price {
  color: var(--lib-brand);
  font-weight: 650;
}

.lib-row__cta {
  display: none;
  gap: 0.35rem;
}

@media (min-width: 720px) {
  .lib-row__cta {
    display: inline-flex;
  }
}

.lib-state {
  padding: 2.5rem 1rem;
  text-align: center;
  color: var(--lib-muted);
  font-size: 0.9rem;
}

.lib-state--panel {
  background: var(--lib-surface);
  border: 1px solid var(--lib-line);
  border-radius: 1.25rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  padding: 2.5rem 1.5rem;
}

.lib-state__glyph {
  width: 3.5rem;
  height: 3.5rem;
  border-radius: 1rem;
  display: grid;
  place-items: center;
  color: var(--lib-brand);
  background: var(--lib-brand-soft);
}

.lib-state__title {
  font-size: 1.05rem;
  font-weight: 650;
  color: var(--lib-ink);
}

.lib-state__text {
  max-width: 26rem;
  font-size: 0.875rem;
  line-height: 1.5;
}
</style>
