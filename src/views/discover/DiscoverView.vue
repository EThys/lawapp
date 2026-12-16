<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import { toast } from 'vue-sonner'
import { useLegalFeedStore } from '@/stores/legalFeed'
import { useAuthStore } from '@/stores/auth'
import { useServerShimmer } from '@/composables/useServerShimmer'
import { createContenu } from '@/api/feed'
import { extractApiError } from '@/api/client'
import AppShimmerFeed from '@/components/loading/AppShimmerFeed.vue'
import {
  formatCommentDate,
  getInitials,
  type LegalFeedItem,
} from '@/data/legalFeed'
import {
  MessageCircle,
  Sparkles,
  Plus,
  X,
  Send,
  Share2,
  Heart,
  Home,
  BookOpen,
  Library,
  LogIn,
  TrendingUp,
  Hash,
  ImagePlus,
  PenLine,
  Brain,
} from '@lucide/vue'

const router = useRouter()
const feedStore = useLegalFeedStore()
const auth = useAuthStore()
const { showShimmer: feedShimmer } = useServerShimmer(computed(() => feedStore.loading))

const feedItems = computed(() => feedStore.feedItems)
/** Tout compte connecté peut publier une capsule (API ContenuRequest + userId). */
const canPublish = computed(() => auth.isAuthenticated)
const displayName = computed(() => {
  const u = auth.currentUser
  if (!u) return 'Visiteur'
  const full = `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim()
  return full || u.email || 'Moi'
})
const displayInitials = computed(() => getInitials(displayName.value))

function resolveUserId(): number | null {
  const u = auth.currentUser
  if (!u) return null
  if (typeof u.apiUserId === 'number' && u.apiUserId > 0) return u.apiUserId
  const n = Number(u.id)
  return Number.isFinite(n) && n > 0 ? n : null
}

const filter = ref<'relevant' | 'latest' | 'top'>('relevant')
const activeId = ref('')
const commentsOpen = ref(false)
const commentSending = ref(false)
const commentError = ref('')
const newComment = ref('')
const likePulse = ref('')
const shareFlash = ref('')
const expandedId = ref('')

const composerOpen = ref(false)
const composeTitle = ref('')
const composeBody = ref('')
const composeInteractive = ref(false)
const composeError = ref('')
const composeSaving = ref(false)
const composeFile = ref<File | null>(null)
const composeFilePreview = ref('')
const fileInputRef = ref<HTMLInputElement | null>(null)

function openComposer() {
  if (!requireAuth()) return
  composeError.value = ''
  composerOpen.value = true
}

function closeComposer() {
  composerOpen.value = false
  composeError.value = ''
}

function onComposeFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0] ?? null
  if (composeFilePreview.value) URL.revokeObjectURL(composeFilePreview.value)
  composeFile.value = file
  composeFilePreview.value =
    file && file.type.startsWith('image/') ? URL.createObjectURL(file) : ''
}

function clearComposeFile() {
  if (composeFilePreview.value) URL.revokeObjectURL(composeFilePreview.value)
  composeFile.value = null
  composeFilePreview.value = ''
  if (fileInputRef.value) fileInputRef.value.value = ''
}

function resetComposer() {
  composeTitle.value = ''
  composeBody.value = ''
  composeInteractive.value = false
  clearComposeFile()
  composeError.value = ''
}

const sortedItems = computed(() => {
  const list = [...feedItems.value]
  if (filter.value === 'latest') {
    return list.sort((a, b) => {
      const da = a.createdAt ? new Date(a.createdAt).getTime() : 0
      const db = b.createdAt ? new Date(b.createdAt).getTime() : 0
      return db - da
    })
  }
  if (filter.value === 'top') {
    return list.sort((a, b) => b.likes + b.comments.length - (a.likes + a.comments.length))
  }
  return list
})

function authorOf(item: LegalFeedItem) {
  return item.authorName?.trim() || 'LawApp50'
}

function authorInitials(item: LegalFeedItem) {
  return getInitials(authorOf(item))
}

function isImageMedia(item: LegalFeedItem) {
  if (!item.mediaUrl) return false
  const kind = (item.mediaKind || '').toUpperCase()
  if (kind.includes('IMAGE') || kind.includes('PHOTO')) return true
  return /\.(jpe?g|png|gif|webp|avif)(\?|$)/i.test(item.mediaUrl)
}

const categories = computed(() => {
  const map = new Map<string, number>()
  for (const item of feedItems.value) {
    map.set(item.category, (map.get(item.category) ?? 0) + 1)
  }
  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8)
})

const activeItem = computed(
  () => feedItems.value.find((i) => i.id === activeId.value) ?? feedItems.value[0],
)

const allComments = computed(() => {
  if (!activeItem.value) return []
  return [...activeItem.value.comments].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  )
})

function tagSlug(category: string) {
  return category
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '')
}

function tagTone(category: string) {
  const tones = [
    { bg: '#eef2f6', fg: '#1e3a5f' },
    { bg: '#e8eef5', fg: '#0d47a1' },
    { bg: '#f0f0f0', fg: '#333333' },
    { bg: '#e6edf4', fg: '#274c77' },
  ]
  let h = 0
  for (let i = 0; i < category.length; i++) h = (h + category.charCodeAt(i) * (i + 1)) % tones.length
  return tones[h]
}

function readMinutes(item: LegalFeedItem) {
  const words = `${item.hook} ${item.content}`.trim().split(/\s+/).length
  return Math.max(1, Math.round(words / 180))
}

function commentCount(item: LegalFeedItem) {
  return item.comments.length
}

function goLogin() {
  void router.push({ path: '/login', query: { redirect: '/discover' } })
}

function requireAuth(): boolean {
  if (auth.isAuthenticated) return true
  goLogin()
  return false
}

function isLiked(item: LegalFeedItem): boolean {
  return feedStore.isLiked(item)
}

function likeCount(item: LegalFeedItem): number {
  return feedStore.displayLikeCount(item)
}

async function toggleLike(item: LegalFeedItem) {
  if (!requireAuth()) return
  likePulse.value = item.id
  window.setTimeout(() => {
    if (likePulse.value === item.id) likePulse.value = ''
  }, 420)
  const res = await feedStore.toggleLike(item)
  if (!res.ok) toast.error(res.error || 'Like impossible')
}

function openComments(id?: string) {
  if (!requireAuth()) return
  if (id) activeId.value = id
  commentsOpen.value = true
  commentError.value = ''
  if (typeof document !== 'undefined') document.body.style.overflow = 'hidden'
}

function closeComments() {
  commentsOpen.value = false
  newComment.value = ''
  commentError.value = ''
  if (typeof document !== 'undefined') document.body.style.overflow = ''
}

function toggleExpand(id: string) {
  expandedId.value = expandedId.value === id ? '' : id
}

async function submitComment() {
  const text = newComment.value.trim()
  if (!text || !activeItem.value) return
  if (!requireAuth()) return

  commentSending.value = true
  commentError.value = ''
  try {
    const { comment, error } = await feedStore.addComment(
      activeItem.value,
      text,
      displayName.value,
    )
    if (!comment) {
      commentError.value = error || 'Impossible de publier le commentaire. Réessayez.'
      toast.error(commentError.value)
      return
    }
    newComment.value = ''
    toast.success('Commentaire publié')
  } finally {
    commentSending.value = false
  }
}

async function shareItem(item: LegalFeedItem) {
  const url = `${window.location.origin}/discover#${item.id}`
  try {
    if (navigator.share) {
      await navigator.share({ title: item.title, text: item.hook, url })
      return
    }
  } catch {
    /* ignore */
  }
  try {
    await navigator.clipboard.writeText(url)
    shareFlash.value = item.id
    window.setTimeout(() => {
      if (shareFlash.value === item.id) shareFlash.value = ''
    }, 1600)
    toast.success('Lien copié')
  } catch {
    /* ignore */
  }
}

async function publishContenu() {
  composeError.value = ''
  if (!requireAuth()) return

  const userId = resolveUserId()
  if (!userId) {
    composeError.value = 'Session incomplète (userId manquant). Reconnectez-vous.'
    return
  }
  if (!composeTitle.value.trim() || !composeBody.value.trim()) {
    composeError.value = 'Titre et texte requis.'
    return
  }

  composeSaving.value = true
  try {
    await createContenu({
      userId,
      title: composeTitle.value.trim(),
      description: composeBody.value.trim(),
      typeContenuId: 1,
      scope: 1,
      is_interactive: composeInteractive.value,
      file: composeFile.value,
    })
    closeComposer()
    resetComposer()
    await feedStore.sync()
    toast.success('Capsule publiée')
  } catch (e) {
    composeError.value = extractApiError(e)
    toast.error(composeError.value || 'Publication impossible')
  } finally {
    composeSaving.value = false
  }
}

onMounted(async () => {
  await feedStore.sync()
  if (feedItems.value[0]) activeId.value = feedItems.value[0].id
  const hash = window.location.hash.replace('#', '')
  if (hash && feedItems.value.some((i) => i.id === hash)) activeId.value = hash
})

watch(feedItems, () => {
  if (!activeId.value && feedItems.value[0]) activeId.value = feedItems.value[0].id
})

watch(
  () => auth.isAuthenticated,
  () => {
    void feedStore.sync()
  },
)

onUnmounted(() => {
  if (typeof document !== 'undefined') document.body.style.overflow = ''
  if (composeFilePreview.value) URL.revokeObjectURL(composeFilePreview.value)
})
</script>

<template>
  <div class="dev">
    <div class="dev-shell">
      <!-- Left nav (DEV.to style) -->
      <aside class="dev-nav" aria-label="Navigation fil">
        <nav class="dev-nav__list">
          <RouterLink to="/" class="dev-nav__link">
            <Home class="w-5 h-5" />
            Accueil
          </RouterLink>
          <RouterLink to="/discover" class="dev-nav__link dev-nav__link--on">
            <BookOpen class="w-5 h-5" />
            Fil d'actualité
          </RouterLink>
          <RouterLink to="/documents" class="dev-nav__link">
            <Library class="w-5 h-5" />
            Bibliothèque
          </RouterLink>
          <RouterLink to="/quiz" class="dev-nav__link">
            <Brain class="w-5 h-5" />
            Quiz
          </RouterLink>
          <RouterLink v-if="!auth.isAuthenticated" to="/login?redirect=/discover" class="dev-nav__link">
            <LogIn class="w-5 h-5" />
            Connexion
          </RouterLink>
        </nav>

        <div v-if="categories.length" class="dev-nav__tags">
          <p class="dev-nav__heading">
            <Hash class="w-3.5 h-3.5" />
            Tags populaires
          </p>
          <button
            v-for="cat in categories"
            :key="cat.name"
            type="button"
            class="dev-tag"
            :style="{ background: tagTone(cat.name).bg, color: tagTone(cat.name).fg }"
          >
            #{{ tagSlug(cat.name) }}
          </button>
        </div>
      </aside>

      <!-- Center feed -->
      <main class="dev-main">
        <header class="dev-header">
          <div>
            <h1 class="dev-header__title">Fil d'actualité</h1>
            <p class="dev-header__sub">
              {{ feedStore.source === 'api' ? 'Capsules en direct' : 'Pour vous, capsules juridiques' }}
            </p>
          </div>
          <button
            v-if="canPublish"
            type="button"
            class="dev-create"
            @click="openComposer"
          >
            <Plus class="w-4 h-4" />
            Publier
          </button>
          <RouterLink
            v-else
            to="/login?redirect=/discover"
            class="dev-create"
          >
            <LogIn class="w-4 h-4" />
            Connexion pour publier
          </RouterLink>
        </header>

        <div class="dev-tabs" role="tablist">
          <button
            type="button"
            class="dev-tabs__btn"
            :class="{ 'dev-tabs__btn--on': filter === 'relevant' }"
            @click="filter = 'relevant'"
          >
            Pertinent
          </button>
          <button
            type="button"
            class="dev-tabs__btn"
            :class="{ 'dev-tabs__btn--on': filter === 'latest' }"
            @click="filter = 'latest'"
          >
            Récent
          </button>
          <button
            type="button"
            class="dev-tabs__btn"
            :class="{ 'dev-tabs__btn--on': filter === 'top' }"
            @click="filter = 'top'"
          >
            <TrendingUp class="w-3.5 h-3.5" />
            Top
          </button>
        </div>

        <!-- Create card -->
        <section class="dev-compose" :class="{ 'dev-compose--guest': !canPublish }">
          <div class="dev-avatar">{{ canPublish ? displayInitials : '?' }}</div>
          <button
            type="button"
            class="dev-compose__input"
            @click="openComposer"
          >
            {{ canPublish ? 'Écrire une capsule juridique…' : 'Connectez-vous pour publier une capsule…' }}
          </button>
          <button
            type="button"
            class="dev-compose__cta"
            @click="openComposer"
          >
            <PenLine class="w-4 h-4" />
            <span>{{ canPublish ? 'Publier' : 'Connexion' }}</span>
          </button>
        </section>

        <AppShimmerFeed v-if="feedShimmer" :slides="4" />

        <div v-else-if="sortedItems.length === 0" class="dev-empty">
          <p>Aucune capsule pour le moment.</p>
          <button type="button" class="dev-create" @click="openComposer">
            <Plus class="w-4 h-4" />
            Publier la première
          </button>
        </div>

        <ul v-else class="dev-feed">
          <li v-for="(item, index) in sortedItems" :id="item.id" :key="item.id">
            <article class="dev-card" :class="{ 'dev-card--featured': index === 0 && filter === 'relevant' }">
              <header class="dev-card__meta">
                <div
                  class="dev-avatar"
                  :style="{ background: tagTone(item.category).fg }"
                >
                  <img
                    v-if="item.authorAvatar"
                    :src="item.authorAvatar"
                    :alt="authorOf(item)"
                    class="dev-avatar__img"
                  />
                  <template v-else>{{ authorInitials(item) }}</template>
                </div>
                <div class="dev-card__who">
                  <p class="dev-card__author">{{ authorOf(item) }}</p>
                  <p class="dev-card__date">
                    {{ item.audience }}, {{ readMinutes(item) }} min de lecture
                  </p>
                </div>
                <span
                  v-if="item.isInteractive"
                  class="dev-pill"
                >
                  <Sparkles class="w-3 h-3" />
                  Interactif
                </span>
              </header>

              <button type="button" class="dev-card__title-btn" @click="toggleExpand(item.id)">
                <h2 class="dev-card__title">{{ item.title }}</h2>
              </button>

              <p class="dev-card__hook">{{ item.hook }}</p>

              <div v-if="isImageMedia(item)" class="dev-card__media">
                <img :src="item.mediaUrl" :alt="item.title" loading="lazy" />
              </div>

              <div class="dev-card__tags">
                <span
                  class="dev-tag"
                  :style="{ background: tagTone(item.category).bg, color: tagTone(item.category).fg }"
                >
                  #{{ tagSlug(item.category) }}
                </span>
                <span class="dev-tag dev-tag--muted">#{{ tagSlug(item.audience) }}</span>
              </div>

              <div v-if="expandedId === item.id" class="dev-card__body">
                <p>{{ item.content }}</p>
                <RouterLink
                  v-if="item.isInteractive || item.quiz"
                  to="/quiz"
                  class="dev-card__quiz-cta"
                >
                  <Brain class="w-4 h-4" />
                  Passer aux quiz structurés
                </RouterLink>
              </div>

              <footer class="dev-card__foot">
                <button
                  type="button"
                  class="dev-react"
                  :class="{
                    'dev-react--on': isLiked(item),
                    'dev-react--pulse': likePulse === item.id,
                  }"
                  @click="toggleLike(item)"
                >
                  <Heart class="w-4 h-4" :fill="isLiked(item) ? 'currentColor' : 'none'" />
                  {{ likeCount(item) }}
                  <span class="dev-react__label">réactions</span>
                </button>
                <button type="button" class="dev-react" @click="openComments(item.id)">
                  <MessageCircle class="w-4 h-4" />
                  {{ commentCount(item) }}
                  <span class="dev-react__label">commentaires</span>
                </button>
                <button type="button" class="dev-react" @click="shareItem(item)">
                  <Share2 class="w-4 h-4" />
                  <span class="dev-react__label">{{ shareFlash === item.id ? 'Copié' : 'Partager' }}</span>
                </button>
                <button
                  type="button"
                  class="dev-react dev-react--ghost"
                  @click="toggleExpand(item.id)"
                >
                  {{ expandedId === item.id ? 'Réduire' : 'Lire' }}
                </button>
              </footer>
            </article>
          </li>
        </ul>
      </main>

      <!-- Right sidebar -->
      <aside class="dev-side" aria-label="À découvrir">
        <section class="dev-box">
          <h2 class="dev-box__title">#discuss</h2>
          <p class="dev-box__text">
            Posez vos questions de droit, partagez une décision ou un cas pratique.
          </p>
          <button
            type="button"
            class="dev-box__btn"
            @click="openComposer"
          >
            {{ canPublish ? 'Publier une capsule' : 'Se connecter pour publier' }}
          </button>
        </section>

        <section v-if="categories.length" class="dev-box">
          <h2 class="dev-box__title">Tags trending</h2>
          <ul class="dev-side-tags">
            <li v-for="cat in categories" :key="cat.name">
              <span
                class="dev-tag"
                :style="{ background: tagTone(cat.name).bg, color: tagTone(cat.name).fg }"
              >
                #{{ tagSlug(cat.name) }}
              </span>
              <span class="dev-side-tags__count">{{ cat.count }} capsule{{ cat.count > 1 ? 's' : '' }}</span>
            </li>
          </ul>
        </section>

        <section class="dev-box dev-box--soft">
          <h2 class="dev-box__title">Bibliothèque</h2>
          <p class="dev-box__text">Livres, notes et examens blancs pour aller plus loin.</p>
          <RouterLink to="/documents" class="dev-box__link">Ouvrir la bibliothèque →</RouterLink>
        </section>
      </aside>
    </div>

    <!-- Comments drawer (right) -->
    <Teleport to="body">
      <div
        v-if="commentsOpen"
        class="dev-drawer-root"
        role="dialog"
        aria-modal="true"
        aria-label="Commentaires"
      >
        <button type="button" class="dev-drawer-backdrop" aria-label="Fermer" @click="closeComments" />
        <aside class="dev-drawer">
          <div class="dev-drawer__head">
            <div>
              <p class="dev-drawer__label">Discussion</p>
              <p class="dev-drawer__topic">{{ activeItem?.title }}</p>
            </div>
            <button type="button" class="dev-icon" aria-label="Fermer" @click="closeComments">
              <X class="w-4 h-4" />
            </button>
          </div>

          <div class="dev-drawer__list">
            <p v-if="allComments.length === 0" class="dev-drawer__empty">
              Aucun commentaire. Lancez la discussion.
            </p>
            <article v-for="c in allComments" :key="c.id" class="dev-comment">
              <div class="dev-avatar dev-avatar--sm">{{ getInitials(c.author) }}</div>
              <div class="dev-comment__bubble">
                <div class="dev-comment__meta">
                  <strong>{{ c.author }}</strong>
                  <time>{{ formatCommentDate(c.createdAt) }}</time>
                </div>
                <p>{{ c.text }}</p>
              </div>
            </article>
          </div>

          <form class="dev-drawer__form" @submit.prevent="submitComment">
            <p class="dev-drawer__as">En tant que <strong>{{ displayName }}</strong></p>
            <p v-if="commentError" class="dev-drawer__error">{{ commentError }}</p>
            <div class="dev-drawer__compose">
              <textarea
                v-model="newComment"
                rows="3"
                class="dev-input"
                placeholder="Ajouter à la discussion…"
              />
              <button
                type="submit"
                class="dev-send"
                :disabled="!newComment.trim() || commentSending"
                aria-label="Envoyer"
              >
                <Send class="w-4 h-4" />
              </button>
            </div>
          </form>
        </aside>
      </div>
    </Teleport>

    <!-- Publish modal -->
    <Teleport to="body">
      <div
        v-if="composerOpen"
        class="pub-overlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pub-title"
        @click.self="closeComposer"
      >
        <form class="pub-sheet" @submit.prevent="publishContenu">
          <header class="pub-sheet__head">
            <h2 id="pub-title">Nouvelle capsule</h2>
            <button type="button" class="pub-icon" aria-label="Fermer" @click="closeComposer">
              <X class="w-5 h-5" />
            </button>
          </header>

          <div class="pub-sheet__body">
            <div class="pub-author">
              <div class="pub-author__avatar">{{ displayInitials }}</div>
              <div>
                <p class="pub-author__name">{{ displayName }}</p>
                <p class="pub-author__hint">Visible sur le fil d'actualité</p>
              </div>
            </div>

            <input
              v-model="composeTitle"
              class="pub-title"
              type="text"
              placeholder="Titre de la capsule"
              maxlength="160"
              required
              autofocus
            />

            <textarea
              v-model="composeBody"
              class="pub-body"
              rows="8"
              placeholder="Écrivez votre texte…"
              required
            />

            <div v-if="composeFilePreview" class="pub-preview">
              <img :src="composeFilePreview" alt="" />
              <button type="button" class="pub-preview__remove" @click="clearComposeFile">
                <X class="w-4 h-4" />
              </button>
            </div>

            <div class="pub-toolbar">
              <input
                ref="fileInputRef"
                type="file"
                class="sr-only"
                accept="image/*,video/*,audio/*,.pdf"
                @change="onComposeFileChange"
              />
              <button type="button" class="pub-tool" @click="fileInputRef?.click()">
                <ImagePlus class="w-4 h-4" />
                Média
              </button>
              <label class="pub-tool pub-tool--toggle">
                <input v-model="composeInteractive" type="checkbox" />
                Quiz
              </label>
              <span v-if="composeFile && !composeFilePreview" class="pub-file">{{ composeFile.name }}</span>
            </div>

            <p v-if="composeError" class="pub-error">{{ composeError }}</p>
          </div>

          <footer class="pub-sheet__foot">
            <button type="button" class="pub-btn pub-btn--ghost" @click="closeComposer">
              Annuler
            </button>
            <button
              type="submit"
              class="pub-btn pub-btn--primary"
              :disabled="composeSaving || !composeTitle.trim() || !composeBody.trim()"
            >
              {{ composeSaving ? 'Publication…' : 'Publier' }}
            </button>
          </footer>
        </form>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.dev {
  --ink: #171717;
  --muted: #575757;
  --faint: #8a8a8a;
  --line: #e3e3e3;
  --surface: #ffffff;
  --bg: #f5f5f5;
  --brand: #0d47a1;
  --react: #0d47a1;
  min-height: calc(100svh - 8.5rem);
  background: var(--bg);
  color: var(--ink);
}

.dev-shell {
  max-width: 1280px;
  margin: 0 auto;
  padding: 1rem 0.75rem 3rem;
  display: grid;
  gap: 1rem;
  grid-template-columns: 1fr;
}

@media (min-width: 960px) {
  .dev-shell {
    grid-template-columns: 14rem minmax(0, 1fr);
    padding: 1.25rem 1rem 3rem;
  }
}

@media (min-width: 1200px) {
  .dev-shell {
    grid-template-columns: 15rem minmax(0, 1fr) 18rem;
  }
}

.dev-nav {
  display: none;
}

@media (min-width: 960px) {
  .dev-nav {
    display: block;
    position: sticky;
    top: 6.5rem;
    align-self: start;
  }
}

.dev-nav__list {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.dev-nav__link {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.55rem 0.75rem;
  border-radius: 0.55rem;
  color: var(--ink);
  text-decoration: none;
  font-size: 0.95rem;
  font-weight: 550;
}

.dev-nav__link:hover {
  background: #ebebeb;
}

.dev-nav__link--on {
  background: #ebebeb;
  color: var(--ink);
  font-weight: 700;
}

.dev-nav__tags {
  margin-top: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.dev-nav__heading {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.78rem;
  font-weight: 750;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
  margin-bottom: 0.35rem;
}

.dev-main {
  min-width: 0;
}

.dev-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 0.75rem;
}

.dev-header__title {
  font-size: 1.55rem;
  font-weight: 800;
  letter-spacing: -0.03em;
}

.dev-header__sub {
  margin-top: 0.15rem;
  font-size: 0.875rem;
  color: var(--muted);
}

.dev-create {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 2.35rem;
  padding: 0 0.95rem;
  border: 0;
  border-radius: 0.55rem;
  background: var(--brand);
  color: #fff;
  font-size: 0.875rem;
  font-weight: 700;
  cursor: pointer;
  text-decoration: none;
  white-space: nowrap;
}

.dev-create:hover {
  filter: brightness(1.05);
}

.dev-create--block {
  width: 100%;
  justify-content: center;
  height: 2.6rem;
}

.dev-tabs {
  display: flex;
  gap: 0.25rem;
  margin-bottom: 0.75rem;
  border-bottom: 1px solid var(--line);
}

.dev-tabs__btn {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  height: 2.4rem;
  padding: 0 0.85rem;
  border: 0;
  background: transparent;
  color: var(--muted);
  font-size: 0.95rem;
  font-weight: 650;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
}

.dev-tabs__btn--on {
  color: var(--ink);
  border-bottom-color: var(--ink);
}

.dev-card__quiz-cta {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin-top: 0.85rem;
  height: 2.2rem;
  padding: 0 0.85rem;
  border-radius: 0.45rem;
  background: #171717;
  color: #fff;
  font-size: 0.85rem;
  font-weight: 700;
  text-decoration: none;
}

.dev-compose {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.85rem 1rem;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 0.65rem;
  margin-bottom: 0.75rem;
}

.dev-compose--guest {
  border-style: dashed;
}

.dev-compose__input {
  flex: 1;
  text-align: left;
  height: 2.4rem;
  padding: 0 0.9rem;
  border: 1px solid var(--line);
  border-radius: 0.55rem;
  background: var(--bg);
  color: var(--muted);
  font-size: 0.95rem;
  cursor: pointer;
}

.dev-compose__input:hover {
  border-color: #c5c5c5;
}

.dev-compose__cta {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 2.4rem;
  padding: 0 0.9rem;
  border: 0;
  border-radius: 0.55rem;
  background: var(--brand);
  color: #fff;
  font-size: 0.875rem;
  font-weight: 700;
  cursor: pointer;
  flex-shrink: 0;
}

.dev-compose__cta:hover {
  filter: brightness(1.05);
}

@media (max-width: 640px) {
  .dev-compose__cta span {
    display: none;
  }
}

.dev-avatar {
  width: 2rem;
  height: 2rem;
  border-radius: 999px;
  display: grid;
  place-items: center;
  background: var(--brand);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 750;
  flex-shrink: 0;
  overflow: hidden;
}

.dev-avatar__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.dev-avatar--sm {
  width: 1.75rem;
  height: 1.75rem;
  font-size: 0.65rem;
  background: #e5e5e5;
  color: var(--ink);
}

.dev-card__media {
  margin: 0.65rem 0 0.85rem;
  border-radius: 0.55rem;
  overflow: hidden;
  border: 1px solid var(--line);
  background: #f4f4f5;
}

.dev-card__media img {
  display: block;
  width: 100%;
  max-height: 22rem;
  object-fit: cover;
}

.dev-feed {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.dev-card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 0.65rem;
  padding: 1rem 1.1rem 0.7rem;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
  animation: dev-in 0.35s ease both;
}

.dev-card:hover {
  border-color: #cfcfcf;
  box-shadow: 0 0 0 1px #cfcfcf;
}

.dev-card--featured {
  border-color: #cfcfcf;
}

@keyframes dev-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.dev-card__meta {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  margin-bottom: 0.65rem;
}

.dev-card__who {
  min-width: 0;
  flex: 1;
}

.dev-card__author {
  font-size: 0.875rem;
  font-weight: 700;
}

.dev-card__date {
  font-size: 0.75rem;
  color: var(--faint);
}

.dev-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  height: 1.45rem;
  padding: 0 0.5rem;
  border-radius: 999px;
  background: #f0f0f0;
  color: #333;
  font-size: 0.68rem;
  font-weight: 700;
}

.dev-card__title-btn {
  display: block;
  width: 100%;
  text-align: left;
  border: 0;
  background: none;
  padding: 0;
  cursor: pointer;
}

.dev-card__title {
  font-size: clamp(1.2rem, 2.4vw, 1.55rem);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.25;
  color: var(--ink);
}

.dev-card__title-btn:hover .dev-card__title {
  color: var(--brand);
}

.dev-card__hook {
  margin-top: 0.45rem;
  font-size: 0.95rem;
  line-height: 1.5;
  color: var(--muted);
}

.dev-card__tags {
  margin-top: 0.7rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.dev-tag {
  display: inline-flex;
  align-items: center;
  height: 1.7rem;
  padding: 0 0.55rem;
  border-radius: 0.4rem;
  font-size: 0.8rem;
  font-weight: 650;
  border: 0;
  cursor: default;
}

.dev-tag--muted {
  background: #f0f0f0;
  color: var(--muted);
}

.dev-card__body {
  margin-top: 0.85rem;
  padding-top: 0.85rem;
  border-top: 1px solid var(--line);
  font-size: 0.95rem;
  line-height: 1.65;
  color: #333;
  animation: dev-in 0.28s ease both;
}

.dev-card__foot {
  margin-top: 0.75rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  align-items: center;
}

.dev-react {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 2.1rem;
  padding: 0 0.65rem;
  border: 0;
  border-radius: 0.45rem;
  background: transparent;
  color: var(--muted);
  font-size: 0.875rem;
  font-weight: 650;
  cursor: pointer;
}

.dev-react:hover {
  background: #f0f0f0;
  color: var(--ink);
}

.dev-react--on {
  color: var(--react);
  background: #e8eef5;
}

.dev-react--pulse {
  animation: like-pop 0.4s ease;
}

.dev-react--ghost {
  margin-left: auto;
  color: var(--brand);
}

.dev-react__label {
  display: none;
}

@media (min-width: 640px) {
  .dev-react__label {
    display: inline;
  }
}

@keyframes like-pop {
  0% {
    transform: scale(1);
  }
  40% {
    transform: scale(1.12);
  }
  100% {
    transform: scale(1);
  }
}

.dev-side {
  display: none;
}

@media (min-width: 1200px) {
  .dev-side {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    position: sticky;
    top: 6.5rem;
    align-self: start;
  }
}

.dev-box {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 0.65rem;
  padding: 1rem;
}

.dev-box--soft {
  background: #f7f7f7;
  border-color: #e3e3e3;
}

.dev-box__title {
  font-size: 1rem;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.dev-box__text {
  margin-top: 0.45rem;
  font-size: 0.875rem;
  line-height: 1.45;
  color: var(--muted);
}

.dev-box__btn {
  margin-top: 0.75rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 2.15rem;
  padding: 0 0.85rem;
  border-radius: 0.5rem;
  border: 1px solid var(--brand);
  background: transparent;
  color: var(--brand);
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
  text-decoration: none;
}

.dev-box__btn:hover {
  background: #f0f0f0;
}

.dev-box__link {
  display: inline-block;
  margin-top: 0.65rem;
  color: var(--brand);
  font-size: 0.875rem;
  font-weight: 700;
  text-decoration: none;
}

.dev-side-tags {
  list-style: none;
  margin: 0.65rem 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.dev-side-tags li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.dev-side-tags__count {
  font-size: 0.75rem;
  color: var(--faint);
}

.dev-empty {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 0.65rem;
  padding: 2.5rem 1rem;
  text-align: center;
  color: var(--muted);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

.dev-icon {
  width: 2rem;
  height: 2rem;
  border: 0;
  border-radius: 999px;
  background: #f0f0f0;
  color: var(--muted);
  display: grid;
  place-items: center;
  cursor: pointer;
}

.dev-input {
  width: 100%;
  border: 1px solid var(--line);
  background: #fff;
  border-radius: 0.55rem;
  padding: 0.7rem 0.85rem;
  font-size: 0.95rem;
  outline: none;
  resize: vertical;
}

.dev-input:focus {
  border-color: var(--brand);
  box-shadow: 0 0 0 3px rgba(13, 71, 161, 0.12);
}

.dev-check {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.875rem;
  color: var(--muted);
}

.dev-create:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>

<style>
/* Publish modal (Teleport) */
.pub-overlay {
  position: fixed;
  inset: 0;
  z-index: 90;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgba(23, 23, 23, 0.48);
}

.pub-sheet {
  width: min(34rem, 100%);
  max-height: min(90vh, 40rem);
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 1px solid #e3e3e3;
  border-radius: 0.75rem;
  overflow: hidden;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.16);
}

.pub-sheet__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.9rem 1.1rem;
  border-bottom: 1px solid #e3e3e3;
  flex-shrink: 0;
}

.pub-sheet__head h2 {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 750;
  color: #171717;
}

.pub-icon {
  width: 2.1rem;
  height: 2.1rem;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 0.45rem;
  background: transparent;
  color: #575757;
  cursor: pointer;
}

.pub-icon:hover {
  background: #f0f0f0;
  color: #171717;
}

.pub-sheet__body {
  flex: 1;
  overflow: auto;
  padding: 1rem 1.1rem 0.85rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.pub-author {
  display: flex;
  align-items: center;
  gap: 0.7rem;
}

.pub-author__avatar {
  width: 2.35rem;
  height: 2.35rem;
  border-radius: 999px;
  display: grid;
  place-items: center;
  background: #0d47a1;
  color: #fff;
  font-size: 0.75rem;
  font-weight: 750;
  flex-shrink: 0;
}

.pub-author__name {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 700;
  color: #171717;
}

.pub-author__hint {
  margin: 0.1rem 0 0;
  font-size: 0.78rem;
  color: #8a8a8a;
}

.pub-title {
  width: 100%;
  border: 0;
  border-bottom: 1px solid #e3e3e3;
  border-radius: 0;
  padding: 0.35rem 0 0.65rem;
  font-size: 1.2rem;
  font-weight: 750;
  color: #171717;
  outline: none;
  background: transparent;
}

.pub-title::placeholder,
.pub-body::placeholder {
  color: #a3a3a3;
  font-weight: 500;
}

.pub-body {
  width: 100%;
  border: 0;
  border-radius: 0;
  padding: 0;
  min-height: 9rem;
  font-size: 0.98rem;
  line-height: 1.55;
  color: #171717;
  outline: none;
  resize: vertical;
  background: transparent;
}

.pub-preview {
  position: relative;
  border: 1px solid #e3e3e3;
  border-radius: 0.55rem;
  overflow: hidden;
  background: #f5f5f5;
}

.pub-preview img {
  display: block;
  width: 100%;
  max-height: 12rem;
  object-fit: cover;
}

.pub-preview__remove {
  position: absolute;
  top: 0.45rem;
  right: 0.45rem;
  width: 1.85rem;
  height: 1.85rem;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 999px;
  background: rgba(23, 23, 23, 0.72);
  color: #fff;
  cursor: pointer;
}

.pub-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
  padding-top: 0.15rem;
}

.pub-tool {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 2.1rem;
  padding: 0 0.75rem;
  border: 1px solid #e3e3e3;
  border-radius: 0.45rem;
  background: #fff;
  color: #333;
  font-size: 0.82rem;
  font-weight: 650;
  cursor: pointer;
}

.pub-tool:hover {
  background: #f5f5f5;
}

.pub-tool--toggle {
  cursor: pointer;
}

.pub-tool--toggle input {
  accent-color: #0d47a1;
}

.pub-file {
  font-size: 0.78rem;
  color: #8a8a8a;
  max-width: 10rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pub-error {
  margin: 0;
  font-size: 0.85rem;
  color: #b91c1c;
}

.pub-sheet__foot {
  display: flex;
  justify-content: flex-end;
  gap: 0.55rem;
  padding: 0.85rem 1.1rem;
  border-top: 1px solid #e3e3e3;
  background: #fafafa;
  flex-shrink: 0;
}

.pub-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 6.5rem;
  height: 2.55rem;
  padding: 0 1.15rem;
  border-radius: 0.5rem;
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
}

.pub-btn--ghost {
  border: 1px solid #d4d4d4;
  background: #fff;
  color: #171717;
}

.pub-btn--ghost:hover {
  background: #f5f5f5;
}

.pub-btn--primary {
  border: 0;
  background: #0d47a1;
  color: #fff;
}

.pub-btn--primary:hover:not(:disabled) {
  background: #0a3a82;
}

.pub-btn--primary:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>

<style>
.dev-drawer-root {
  position: fixed;
  inset: 0;
  z-index: 80;
}

.dev-drawer-backdrop {
  position: absolute;
  inset: 0;
  border: 0;
  background: rgba(0, 0, 0, 0.4);
  cursor: pointer;
}

.dev-drawer {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(26rem, 92vw);
  background: #fff;
  display: flex;
  flex-direction: column;
  box-shadow: -10px 0 30px rgba(0, 0, 0, 0.12);
  animation: dev-slide 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes dev-slide {
  from {
    transform: translateX(100%);
  }
  to {
    transform: none;
  }
}

.dev-drawer__head {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1rem;
  border-bottom: 1px solid #e3e3e3;
}

.dev-drawer__label {
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #8a8a8a;
  font-weight: 700;
}

.dev-drawer__topic {
  margin-top: 0.2rem;
  font-weight: 800;
  font-size: 1rem;
}

.dev-drawer__list {
  flex: 1;
  overflow-y: auto;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.dev-drawer__empty {
  color: #575757;
  font-size: 0.9rem;
}

.dev-comment {
  display: flex;
  gap: 0.55rem;
}

.dev-comment__bubble {
  background: #f5f5f5;
  border-radius: 0.75rem;
  padding: 0.55rem 0.75rem;
  font-size: 0.9rem;
  line-height: 1.45;
}

.dev-comment__meta {
  display: flex;
  gap: 0.45rem;
  align-items: baseline;
  margin-bottom: 0.15rem;
}

.dev-comment__meta time {
  font-size: 0.7rem;
  color: #8a8a8a;
}

.dev-drawer__form {
  padding: 0.85rem 1rem 1rem;
  border-top: 1px solid #e3e3e3;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.dev-drawer__as {
  font-size: 0.78rem;
  color: #575757;
}

.dev-drawer__error {
  font-size: 0.8rem;
  color: #b91c1c;
}

.dev-drawer__compose {
  display: flex;
  gap: 0.45rem;
  align-items: flex-end;
}

.dev-send {
  width: 2.45rem;
  height: 2.45rem;
  border: 0;
  border-radius: 0.55rem;
  background: #0d47a1;
  color: #fff;
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
}

.dev-send:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
</style>
