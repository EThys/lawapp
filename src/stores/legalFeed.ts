import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { LEGAL_FEED, type LegalFeedItem, type LegalComment } from '@/data/legalFeed'
import { isApiEnabled } from '@/config/features'
import { useAuthStore } from '@/stores/auth'
import * as feedApi from '@/api/feed'
import { buildFeedFromBundles } from '@/utils/feedMapper'
import { extractApiError } from '@/api/client'
import { generateId } from '@/utils/helpers'
import { unwrapList, unwrapObject } from '@/utils/apiHelpers'

function resolveApiUserId(): number | null {
  const auth = useAuthStore()
  const u = auth.currentUser
  if (!u) return null
  if (typeof u.apiUserId === 'number' && Number.isFinite(u.apiUserId) && u.apiUserId > 0) {
    return u.apiUserId
  }
  const fromId = Number(u.id)
  if (Number.isFinite(fromId) && fromId > 0) return fromId
  return null
}

function asContenuId(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>
    const nested = o.id ?? o.contenuId ?? (o.contenu as Record<string, unknown> | undefined)?.id
    const n = typeof nested === 'number' ? nested : Number(nested)
    if (Number.isFinite(n) && n > 0) return n
  }
  return null
}

export const useLegalFeedStore = defineStore('legalFeed', () => {
  const items = ref<LegalFeedItem[]>([...LEGAL_FEED])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const source = ref<'local' | 'api' | 'mixed'>('local')
  const likedContenuIds = ref<Set<number>>(new Set())
  /** Mapping capsule seed locale → id contenu backend (après match / création). */
  const seedToContenuId = ref<Record<string, number>>({})

  const feedItems = computed(() => items.value)

  function attachContenuId(itemId: string, contenuId: number) {
    seedToContenuId.value = { ...seedToContenuId.value, [itemId]: contenuId }
    const idx = items.value.findIndex((i) => i.id === itemId)
    if (idx >= 0) {
      items.value[idx] = { ...items.value[idx], apiContenuId: contenuId }
      items.value = [...items.value]
    }
  }

  async function sync() {
    if (!isApiEnabled()) {
      items.value = [...LEGAL_FEED]
      source.value = 'local'
      return
    }

    const auth = useAuthStore()

    loading.value = true
    error.value = null
    try {
      const [bundles, statuses] = await Promise.all([
        feedApi.listContenuBundles().catch((e) => {
          console.warn('[LawApp50] listContenuBundles', extractApiError(e))
          return [] as Awaited<ReturnType<typeof feedApi.listContenuBundles>>
        }),
        auth.isAuthenticated
          ? feedApi.listStatuses().catch(() => [])
          : Promise.resolve([]),
      ])

      const apiItems = buildFeedFromBundles(bundles, statuses)
      if (apiItems.length > 0) {
        items.value = apiItems
        source.value = bundles.length > 0 ? 'api' : 'mixed'

        const userId = resolveApiUserId()
        if (userId) {
          const liked = new Set<number>()
          for (const b of bundles) {
            for (const entry of b.likes) {
              if (entry.like.userId === userId && entry.like.like !== false) {
                liked.add(b.contenu.id)
              }
            }
          }
          likedContenuIds.value = liked
        } else {
          likedContenuIds.value = new Set()
        }
      } else {
        // Capsules locales, mais on réutilise les ids backend si un titre matche.
        const byTitle = new Map(
          bundles.map((b) => [b.contenu.title.trim().toLowerCase(), b.contenu.id]),
        )
        items.value = LEGAL_FEED.map((seed) => {
          const matched = byTitle.get(seed.title.trim().toLowerCase())
          const cached = seedToContenuId.value[seed.id]
          const apiContenuId = matched ?? cached
          return apiContenuId ? { ...seed, apiContenuId } : { ...seed }
        })
        source.value = 'local'
      }
    } catch (e) {
      error.value = extractApiError(e)
      items.value = [...LEGAL_FEED]
      source.value = 'local'
    } finally {
      loading.value = false
    }
  }

  /**
   * Garantit un `contenuId` backend pour pouvoir liker / commenter.
   * - item API → id direct
   * - seed locale → match par titre, sinon création si partenaire/admin
   */
  async function ensureContenuId(item: LegalFeedItem): Promise<number> {
    if (item.apiContenuId && item.apiContenuId > 0) return item.apiContenuId
    const cached = seedToContenuId.value[item.id]
    if (cached) return cached

    if (!isApiEnabled()) {
      throw new Error('API désactivée — impossible d’envoyer like/commentaire.')
    }

    const contenus = await feedApi.listContenus()
    const match = contenus.find(
      (c) => c.title?.trim().toLowerCase() === item.title.trim().toLowerCase(),
    )
    if (match?.id) {
      attachContenuId(item.id, match.id)
      return match.id
    }

    const auth = useAuthStore()
    const canPublish =
      auth.currentUser?.isPartner === true ||
      auth.currentUser?.isAdmin === true ||
      auth.currentUser?.certified === true

    if (!canPublish) {
      throw new Error(
        'Ce contenu n’est pas encore publié sur le serveur. Un partenaire doit le publier pour liker/commenter.',
      )
    }

    const publisherId = resolveApiUserId()
    if (!publisherId) {
      throw new Error('Session incomplète (userId manquant). Reconnectez-vous.')
    }

    const created = await feedApi.createContenu({
      userId: publisherId,
      title: item.title,
      description: item.content || item.hook,
      typeContenuId: 1,
      scope: 1,
      is_interactive: Boolean(item.quiz || item.isInteractive),
    })
    const newId =
      asContenuId(created) ||
      asContenuId(unwrapObject(created)) ||
      (() => {
        const list = unwrapList<Record<string, unknown>>(created)
        return list[0] ? asContenuId(list[0]) : null
      })()

    if (!newId) {
      // Re-liste pour récupérer l’id fraîchement créé.
      const again = await feedApi.listContenus()
      const found = again.find(
        (c) => c.title?.trim().toLowerCase() === item.title.trim().toLowerCase(),
      )
      if (!found?.id) {
        throw new Error('Publication du contenu réussie mais id introuvable. Réessayez.')
      }
      attachContenuId(item.id, found.id)
      return found.id
    }

    attachContenuId(item.id, newId)
    return newId
  }

  function isLiked(item: LegalFeedItem): boolean {
    const id = item.apiContenuId ?? seedToContenuId.value[item.id]
    if (!id) return false
    return likedContenuIds.value.has(id)
  }

  function displayLikeCount(item: LegalFeedItem): number {
    return Math.max(0, item.likes)
  }

  function bumpLikeCount(itemId: string, delta: number) {
    const idx = items.value.findIndex((i) => i.id === itemId)
    if (idx < 0) return
    items.value[idx] = {
      ...items.value[idx],
      likes: Math.max(0, items.value[idx].likes + delta),
    }
    items.value = [...items.value]
  }

  async function toggleLike(item: LegalFeedItem): Promise<{ ok: boolean; error?: string }> {
    const userId = resolveApiUserId()
    if (!userId) {
      return { ok: false, error: 'Session incomplète (userId manquant). Reconnectez-vous.' }
    }

    let contenuId: number
    try {
      contenuId = await ensureContenuId(item)
    } catch (e) {
      return { ok: false, error: extractApiError(e) }
    }

    const wasLiked = likedContenuIds.value.has(contenuId)
    const next = new Set(likedContenuIds.value)
    if (wasLiked) next.delete(contenuId)
    else next.add(contenuId)
    likedContenuIds.value = next
    bumpLikeCount(item.id, wasLiked ? -1 : 1)

    try {
      await feedApi.createLike(contenuId, userId)
      return { ok: true }
    } catch (e) {
      const rb = new Set(likedContenuIds.value)
      if (wasLiked) rb.add(contenuId)
      else rb.delete(contenuId)
      likedContenuIds.value = rb
      bumpLikeCount(item.id, wasLiked ? 1 : -1)
      return { ok: false, error: extractApiError(e) }
    }
  }

  async function addComment(
    item: LegalFeedItem,
    text: string,
    author: string,
  ): Promise<{ comment: LegalComment | null; error?: string }> {
    const userId = resolveApiUserId()
    if (!userId) {
      return {
        comment: null,
        error: 'Session incomplète (userId manquant). Reconnectez-vous.',
      }
    }

    try {
      const contenuId = await ensureContenuId(item)
      await feedApi.createCommentaire(contenuId, userId, text)

      const auth = useAuthStore()
      const comment: LegalComment = {
        id: generateId(),
        author: auth.currentUser?.firstName
          ? `${auth.currentUser.firstName} ${auth.currentUser.lastName?.[0] ?? ''}.`
          : author,
        text,
        createdAt: new Date().toISOString(),
      }
      const idx = items.value.findIndex((i) => i.id === item.id)
      if (idx >= 0) {
        items.value[idx] = {
          ...items.value[idx],
          apiContenuId: contenuId,
          comments: [...items.value[idx].comments, comment],
        }
        items.value = [...items.value]
      }
      return { comment }
    } catch (e) {
      return { comment: null, error: extractApiError(e) }
    }
  }

  return {
    items,
    feedItems,
    loading,
    error,
    source,
    sync,
    isLiked,
    displayLikeCount,
    toggleLike,
    addComment,
    ensureContenuId,
  }
})
