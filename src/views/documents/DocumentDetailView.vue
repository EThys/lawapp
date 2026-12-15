<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { useDocumentStore } from '@/stores/documents'
import { isApiEnabled } from '@/config/features'
import { RESOURCE_KIND_LABELS } from '@/api/documents'
import { useServerShimmer } from '@/composables/useServerShimmer'
import AppShimmerDetail from '@/components/loading/AppShimmerDetail.vue'
import {
  ArrowLeft,
  BookOpen,
  ExternalLink,
  Eye,
  Download,
  Maximize2,
  X,
  Share2,
} from '@lucide/vue'

const route = useRoute()
const router = useRouter()
const docStore = useDocumentStore()
const { showShimmer } = useServerShimmer(computed(() => docStore.loading && !docStore.current))

const docId = computed(() => Number(route.params.id))
const viewerOpen = ref(false)
const viewerFullscreen = ref(false)
const shareDone = ref(false)

const doc = computed(() => docStore.current)

const typeLabel = computed(() => {
  const id = doc.value?.typeDocument
  if (id == null) return null
  return docStore.typeDocuments.find((t) => t.id === id)?.titre ?? `Type ${id}`
})

const kindLabel = computed(() => {
  const kind = doc.value?.resourceKind
  if (!kind) return null
  return RESOURCE_KIND_LABELS[kind] ?? kind
})

const fileUrl = computed(() => doc.value?.fileBook?.trim() || '')

const fileKind = computed(() => {
  const url = fileUrl.value
  if (!url) return 'none' as const
  if (/\.pdf(\?|#|$)/i.test(url) || /\/pdf(\?|#|$)/i.test(url)) return 'pdf' as const
  if (/\.(png|jpe?g|gif|webp|svg)(\?|#|$)/i.test(url)) return 'image' as const
  if (/\.(doc|docx|ppt|pptx|xls|xlsx|odt|ods|odp)(\?|#|$)/i.test(url)) return 'office' as const
  return 'other' as const
})

const embedUrl = computed(() => {
  const url = fileUrl.value
  if (!url) return ''
  if (fileKind.value === 'office') {
    return `https://docs.google.com/gview?url=${encodeURIComponent(url)}&embedded=true`
  }
  return url
})

const canEmbed = computed(
  () => fileKind.value === 'pdf' || fileKind.value === 'image' || fileKind.value === 'office',
)

const priceLabel = computed(() => {
  const price = doc.value?.price
  if (price == null) return 'Gratuit'
  if (price === 0) return 'Gratuit'
  return String(price)
})

const publishedLabel = computed(() => {
  if (!doc.value?.datePublication) return null
  return new Date(doc.value.datePublication).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
})

const coverImage = computed(() => doc.value?.backGroundImage?.trim() || '')

function coverTone(id: number) {
  const tones = [
    'linear-gradient(160deg, #0a2f6b 0%, #1565c0 48%, #64b5f6 100%)',
    'linear-gradient(160deg, #111827 0%, #1e3a5f 52%, #64748b 100%)',
    'linear-gradient(160deg, #0d47a1 0%, #1976d2 55%, #90caf9 100%)',
    'linear-gradient(160deg, #0f172a 0%, #0f766e 62%, #5eead4 100%)',
  ]
  return tones[Math.abs(id) % tones.length]
}

async function load() {
  if (!isApiEnabled() || !docId.value) return
  await Promise.all([docStore.fetchById(docId.value), docStore.fetchTypes()])
}

function openViewer() {
  if (!fileUrl.value) return
  viewerOpen.value = true
  if (route.query.view !== '1') {
    void router.replace({ query: { ...route.query, view: '1' } })
  }
}

function closeViewer() {
  viewerOpen.value = false
  viewerFullscreen.value = false
  if (route.query.view) {
    const next = { ...route.query }
    delete next.view
    void router.replace({ query: next })
  }
}

function openInNewTab() {
  if (!fileUrl.value) return
  window.open(fileUrl.value, '_blank', 'noopener,noreferrer')
}

function downloadFile() {
  if (!fileUrl.value) return
  const a = document.createElement('a')
  a.href = fileUrl.value
  a.download = doc.value?.title || 'document'
  a.target = '_blank'
  a.rel = 'noopener noreferrer'
  a.click()
}

async function shareDoc() {
  const title = doc.value?.title || 'Document LawApp50'
  const url = window.location.href.split('?')[0]
  try {
    if (navigator.share) {
      await navigator.share({ title, url })
      return
    }
  } catch {
    /* ignore cancel */
  }
  try {
    await navigator.clipboard.writeText(url)
    shareDone.value = true
    window.setTimeout(() => {
      shareDone.value = false
    }, 1800)
  } catch {
    /* ignore */
  }
}

onMounted(async () => {
  await load()
  if (route.query.view === '1' && fileUrl.value) viewerOpen.value = true
})

watch(docId, async () => {
  viewerOpen.value = false
  await load()
  if (route.query.view === '1' && fileUrl.value) viewerOpen.value = true
})

watch(
  () => [route.query.view, fileUrl.value] as const,
  ([view, url]) => {
    if (view === '1' && url) viewerOpen.value = true
  },
)
</script>

<template>
  <div class="books" :class="{ 'books--reading': viewerOpen }">
    <template v-if="viewerOpen && doc">
      <section class="books-reader" :class="{ 'books-reader--full': viewerFullscreen }" aria-label="Lecteur">
        <header class="books-reader__bar">
          <button type="button" class="books-reader__back" @click="closeViewer">
            <ArrowLeft class="w-4 h-4" />
            Fermer
          </button>
          <p class="books-reader__name">{{ doc.title || `Document #${doc.id}` }}</p>
          <div class="books-reader__tools">
            <button type="button" class="books-icon" aria-label="Plein écran" @click="viewerFullscreen = !viewerFullscreen">
              <Maximize2 class="w-4 h-4" />
            </button>
            <button type="button" class="books-icon" aria-label="Nouvel onglet" @click="openInNewTab">
              <ExternalLink class="w-4 h-4" />
            </button>
            <button type="button" class="books-icon" aria-label="Télécharger" @click="downloadFile">
              <Download class="w-4 h-4" />
            </button>
            <button type="button" class="books-icon" aria-label="Fermer" @click="closeViewer">
              <X class="w-4 h-4" />
            </button>
          </div>
        </header>
        <div class="books-reader__stage">
          <iframe
            v-if="canEmbed"
            class="books-reader__frame"
            :src="embedUrl"
            title="Lecture du document"
            allow="fullscreen"
          />
          <div v-else class="books-reader__empty">
            <p>Prévisualisation indisponible pour ce format.</p>
            <button type="button" class="books-btn books-btn--primary" @click="openInNewTab">
              <ExternalLink class="w-4 h-4" />
              Ouvrir dans le navigateur
            </button>
          </div>
        </div>
      </section>
    </template>

    <template v-else>
      <header class="books-nav">
        <RouterLink to="/documents" class="books-nav__back">
          <ArrowLeft class="w-4 h-4" />
          Bibliothèque
        </RouterLink>
        <button
          v-if="doc"
          type="button"
          class="books-nav__share"
          :aria-label="shareDone ? 'Lien copié' : 'Partager'"
          @click="shareDoc"
        >
          <Share2 class="w-4 h-4" />
          {{ shareDone ? 'Copié' : 'Partager' }}
        </button>
      </header>

      <div v-if="!isApiEnabled()" class="books-state">Mode API requis.</div>
      <AppShimmerDetail v-else-if="showShimmer" />
      <div v-else-if="docStore.error" class="books-state books-state--error">{{ docStore.error }}</div>
      <div v-else-if="!doc" class="books-state">Document introuvable.</div>

      <article v-else class="books-page">
        <div class="books-hero">
          <div class="books-hero__blur" aria-hidden="true">
            <img v-if="coverImage" :src="coverImage" alt="" />
            <div
              v-else
              class="books-hero__blur-tone"
              :style="{ background: coverTone(doc.id) }"
            />
          </div>
          <div class="books-hero__veil" aria-hidden="true" />

          <div class="books-hero__inner">
            <div class="books-cover-wrap">
              <div
                class="books-cover"
                :style="coverImage ? undefined : { background: coverTone(doc.id) }"
              >
                <img
                  v-if="coverImage"
                  :src="coverImage"
                  :alt="doc.title || ''"
                  class="books-cover__img"
                />
                <div v-else class="books-cover__fallback">
                  <span class="books-cover__letter">{{ (doc.title || 'D').charAt(0).toUpperCase() }}</span>
                  <span class="books-cover__kind">{{ kindLabel || typeLabel || 'Document' }}</span>
                </div>
              </div>
            </div>

            <div class="books-info">
              <p class="books-info__genre">{{ kindLabel || typeLabel || 'Ressource' }}</p>
              <h1 class="books-info__title">{{ doc.title || `Document #${doc.id}` }}</h1>
              <p v-if="publishedLabel" class="books-info__meta">Publié le {{ publishedLabel }}</p>

              <div class="books-info__stats">
                <div class="books-stat">
                  <span class="books-stat__label">Prix</span>
                  <span class="books-stat__value">{{ priceLabel }}</span>
                </div>
                <div v-if="doc.premium" class="books-stat">
                  <span class="books-stat__label">Accès</span>
                  <span class="books-stat__value">Premium</span>
                </div>
                <div class="books-stat">
                  <span class="books-stat__label">Format</span>
                  <span class="books-stat__value">
                    {{ fileKind === 'pdf' ? 'PDF' : fileKind === 'office' ? 'Office' : fileKind === 'image' ? 'Image' : fileUrl ? 'Fichier' : '—' }}
                  </span>
                </div>
              </div>

              <div class="books-actions">
                <button
                  v-if="fileUrl"
                  type="button"
                  class="books-btn books-btn--primary books-btn--xl"
                  @click="openViewer"
                >
                  <Eye class="w-5 h-5" />
                  Lire
                </button>
                <button
                  v-if="fileUrl"
                  type="button"
                  class="books-btn books-btn--secondary books-btn--xl"
                  @click="openInNewTab"
                >
                  <ExternalLink class="w-4 h-4" />
                  Navigateur
                </button>
                <p v-else class="books-info__empty">Aucun fichier à ouvrir pour ce document.</p>
              </div>
            </div>
          </div>
        </div>

        <section v-if="doc.description" class="books-section">
          <h2 class="books-section__title">Description</h2>
          <p class="books-section__body">{{ doc.description }}</p>
        </section>

        <section class="books-section books-section--soft">
          <h2 class="books-section__title">Informations</h2>
          <dl class="books-facts">
            <div>
              <dt>Catégorie</dt>
              <dd>{{ kindLabel || typeLabel || '—' }}</dd>
            </div>
            <div>
              <dt>Prix</dt>
              <dd>{{ priceLabel }}</dd>
            </div>
            <div v-if="publishedLabel">
              <dt>Publication</dt>
              <dd>{{ publishedLabel }}</dd>
            </div>
            <div>
              <dt>Identifiant</dt>
              <dd>#{{ doc.id }}</dd>
            </div>
          </dl>

          <div v-if="fileUrl" class="books-section__cta">
            <button type="button" class="books-btn books-btn--primary" @click="openViewer">
              <BookOpen class="w-4 h-4" />
              Lire dans le navigateur
            </button>
            <button type="button" class="books-btn books-btn--ghost" @click="downloadFile">
              <Download class="w-4 h-4" />
              Télécharger
            </button>
          </div>
        </section>
      </article>
    </template>
  </div>
</template>

<style scoped>
.books {
  --ink: #0b1220;
  --muted: #5b6b7c;
  --faint: #8b9aab;
  --line: rgba(15, 23, 42, 0.08);
  --surface: #ffffff;
  --bg: #f3f6fa;
  --brand: #0d47a1;
  --brand-dark: #0a2f6b;
  min-height: calc(100svh - 8.5rem);
  background: var(--bg);
  color: var(--ink);
}

.books--reading {
  min-height: 100svh;
  background: #05070d;
}

.books-nav {
  max-width: 68rem;
  margin: 0 auto;
  padding: 1rem 1.25rem 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  position: relative;
  z-index: 3;
}

.books-nav__back,
.books-nav__share {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  height: 2.25rem;
  padding: 0 0.85rem;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: color-mix(in srgb, var(--surface) 86%, transparent);
  backdrop-filter: blur(12px);
  color: var(--muted);
  font-size: 0.8125rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition: color 0.2s ease, background 0.2s ease;
}

.books-nav__back:hover,
.books-nav__share:hover {
  color: var(--ink);
  background: var(--surface);
}

.books-page {
  position: relative;
  padding-bottom: 3.5rem;
}

.books-hero {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  margin-top: -3rem;
  padding-top: 3rem;
}

.books-hero__blur {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
}

.books-hero__blur img,
.books-hero__blur-tone {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform: scale(1.18);
  filter: blur(48px) saturate(1.25);
}

.books-hero__blur-tone {
  filter: none;
  opacity: 0.85;
}

.books-hero__veil {
  position: absolute;
  inset: 0;
  z-index: 1;
  background:
    linear-gradient(180deg, rgba(243, 246, 250, 0.28) 0%, rgba(243, 246, 250, 0.72) 42%, var(--bg) 100%),
    radial-gradient(ellipse 70% 55% at 50% 20%, rgba(255, 255, 255, 0.35), transparent 70%);
}

.books-hero__inner {
  position: relative;
  z-index: 2;
  max-width: 68rem;
  margin: 0 auto;
  padding: 2.5rem 1.25rem 1.5rem;
  display: grid;
  gap: 1.75rem;
  justify-items: center;
  text-align: center;
}

@media (min-width: 860px) {
  .books-hero__inner {
    grid-template-columns: 15.5rem 1fr;
    align-items: end;
    justify-items: start;
    text-align: left;
    gap: 2.5rem;
    padding: 3.25rem 1.25rem 2rem;
  }
}

.books-cover-wrap {
  perspective: 900px;
}

.books-cover {
  width: min(72vw, 15.5rem);
  aspect-ratio: 2 / 3;
  border-radius: 0.65rem;
  overflow: hidden;
  background: #1e293b;
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 0.22) inset,
    0 2px 4px rgba(15, 23, 42, 0.12),
    0 28px 50px -18px rgba(15, 23, 42, 0.55),
    0 48px 80px -40px rgba(13, 71, 161, 0.35);
  transform: rotateY(-6deg) rotateX(2deg);
  transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
  animation: books-cover-in 0.7s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.books-cover:hover {
  transform: rotateY(0deg) rotateX(0deg) translateY(-4px);
}

@keyframes books-cover-in {
  from {
    opacity: 0;
    transform: rotateY(-12deg) translateY(18px) scale(0.96);
  }
  to {
    opacity: 1;
    transform: rotateY(-6deg) rotateX(2deg);
  }
}

.books-cover__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.books-cover__fallback {
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 1.15rem 1rem;
  color: #fff;
}

.books-cover__letter {
  font-family: var(--font-display);
  font-size: 3.4rem;
  font-weight: 750;
  letter-spacing: -0.05em;
  line-height: 1;
}

.books-cover__kind {
  font-size: 0.68rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  opacity: 0.82;
  font-weight: 650;
}

.books-info {
  width: min(100%, 34rem);
  animation: books-fade 0.55s ease 0.08s both;
}

@keyframes books-fade {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.books-info__genre {
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--brand);
}

.books-info__title {
  margin-top: 0.45rem;
  font-family: var(--font-display);
  font-size: clamp(1.85rem, 4.2vw, 3rem);
  font-weight: 780;
  letter-spacing: -0.04em;
  line-height: 1.08;
}

.books-info__meta {
  margin-top: 0.55rem;
  font-size: 0.9rem;
  color: var(--muted);
}

.books-info__stats {
  margin-top: 1.25rem;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.65rem;
  padding: 0.85rem 0;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
}

.books-stat {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}

.books-stat__label {
  font-size: 0.68rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--faint);
  font-weight: 650;
}

.books-stat__value {
  font-size: 0.92rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.books-actions {
  margin-top: 1.35rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  justify-content: center;
}

@media (min-width: 860px) {
  .books-actions {
    justify-content: flex-start;
  }
}

.books-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  height: 2.55rem;
  padding: 0 1.15rem;
  border-radius: 999px;
  border: 0;
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
}

.books-btn--xl {
  height: 3rem;
  padding: 0 1.45rem;
  font-size: 1rem;
  min-width: 8.5rem;
}

.books-btn--primary {
  background: linear-gradient(180deg, #1565c0 0%, var(--brand) 100%);
  color: #fff;
  box-shadow: 0 14px 28px -16px rgba(13, 71, 161, 0.9);
}

.books-btn--primary:hover {
  transform: translateY(-1px);
  background: linear-gradient(180deg, #1976d2 0%, var(--brand-dark) 100%);
}

.books-btn--secondary {
  background: rgba(15, 23, 42, 0.06);
  color: var(--ink);
}

.books-btn--secondary:hover {
  background: rgba(15, 23, 42, 0.1);
}

.books-btn--ghost {
  background: transparent;
  color: var(--brand);
  border: 1px solid color-mix(in srgb, var(--brand) 22%, var(--line));
}

.books-btn--ghost:hover {
  background: rgba(13, 71, 161, 0.06);
}

.books-info__empty {
  font-size: 0.9rem;
  color: var(--muted);
}

.books-section {
  max-width: 68rem;
  margin: 0 auto;
  padding: 1.75rem 1.25rem 0;
}

.books-section--soft {
  margin-top: 1.5rem;
  padding: 1.5rem 1.25rem 1.75rem;
  background: var(--surface);
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
}

@media (min-width: 860px) {
  .books-section--soft {
    margin: 1.75rem auto 0;
    max-width: 65.5rem;
    border: 1px solid var(--line);
    border-radius: 1.35rem;
    padding: 1.75rem;
  }
}

.books-section__title {
  font-size: 1.15rem;
  font-weight: 750;
  letter-spacing: -0.02em;
}

.books-section__body {
  margin-top: 0.75rem;
  max-width: 42rem;
  font-size: 0.98rem;
  line-height: 1.7;
  color: var(--muted);
  white-space: pre-wrap;
}

.books-facts {
  margin-top: 1rem;
  display: grid;
  gap: 0.85rem 1.25rem;
  grid-template-columns: 1fr 1fr;
}

@media (min-width: 720px) {
  .books-facts {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.books-facts dt {
  font-size: 0.7rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--faint);
  font-weight: 650;
}

.books-facts dd {
  margin-top: 0.25rem;
  font-size: 0.92rem;
  font-weight: 650;
}

.books-section__cta {
  margin-top: 1.35rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
}

.books-state {
  max-width: 40rem;
  margin: 2rem auto;
  padding: 2rem 1.25rem;
  text-align: center;
  color: var(--muted);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 1.15rem;
}

.books-state--error {
  color: #b91c1c;
  background: #fef2f2;
  border-color: #fecaca;
}

.books-reader {
  position: fixed;
  inset: 0;
  z-index: 90;
  display: flex;
  flex-direction: column;
  background: #05070d;
}

.books-reader__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.7rem 0.85rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.03);
  color: #e2e8f0;
}

.books-reader__back {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 2.1rem;
  padding: 0 0.75rem;
  border: 0;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  color: #e2e8f0;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.books-reader__name {
  flex: 1;
  min-width: 0;
  text-align: center;
  font-size: 0.875rem;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.books-reader__tools {
  display: inline-flex;
  gap: 0.2rem;
}

.books-icon {
  width: 2.15rem;
  height: 2.15rem;
  border: 0;
  border-radius: 0.55rem;
  background: transparent;
  color: #cbd5e1;
  display: grid;
  place-items: center;
  cursor: pointer;
}

.books-icon:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
}

.books-reader__stage {
  flex: 1;
  min-height: 0;
  background: #020617;
}

.books-reader__frame {
  width: 100%;
  height: 100%;
  border: 0;
  background: #fff;
}

.books-reader__empty {
  height: 100%;
  min-height: 70svh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  color: #94a3b8;
  padding: 2rem;
  text-align: center;
}
</style>
