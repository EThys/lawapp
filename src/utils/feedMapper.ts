import type { StatusPost } from '@/api/types'
import type { ContenuBundle, FeedUserSnippet } from '@/api/feed'
import type { LegalFeedItem, LegalComment } from '@/data/legalFeed'

function firstSentence(text: string): string {
  const trimmed = text.trim()
  if (!trimmed) return ''
  const match = trimmed.match(/^[^.!?]+[.!?]?/)
  return match?.[0]?.trim() || trimmed.slice(0, 120)
}

function authorLabel(user?: FeedUserSnippet): string {
  if (!user) return 'LawApp50'
  const full = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim()
  if (full) return full
  if (user.username?.replace(/^@/, '').trim()) return user.username
  if (user.email) return user.email.split('@')[0] || 'Utilisateur'
  return 'Utilisateur'
}

function authorAvatar(user?: FeedUserSnippet): string | null {
  return user?.image || user?.images || null
}

export function buildFeedFromBundles(
  bundles: ContenuBundle[],
  statuses: StatusPost[] = [],
): LegalFeedItem[] {
  const fromContenu: LegalFeedItem[] = bundles.map((b) => {
    const c = b.contenu
    const description = c.description?.trim() || c.title
    const hook = firstSentence(description) || c.title
    const interactive = c.is_interactive === true || c.isInteractive === true
    const typeName = b.typeContenu?.name?.trim() || 'Juridique'
    const comments: LegalComment[] = b.commentaires.map((entry) => ({
      id: String(entry.commentaire.id),
      apiId: entry.commentaire.id,
      author: authorLabel(entry.user),
      text: entry.commentaire.description,
      createdAt: entry.commentaire.createdAt ?? new Date().toISOString(),
    }))
    const activeLikes = b.likes.filter((l) => l.like.like !== false)

    return {
      id: `c-${c.id}`,
      apiContenuId: c.id,
      kind: 'contenu' as const,
      category: typeName,
      title: c.title,
      hook,
      content: description,
      audience: 'Tous publics' as const,
      likes: activeLikes.length,
      comments,
      isInteractive: interactive,
      authorName: authorLabel(b.user),
      authorAvatar: authorAvatar(b.user),
      authorUserId: b.user?.userId ?? c.userId,
      mediaUrl: c.fileContent?.trim() || undefined,
      mediaKind: typeName,
      createdAt: c.createdAt,
      quiz: interactive
        ? {
            question: `Quelle affirmation résume le mieux « ${c.title} » ?`,
            answer: hook,
            choices: [
              hook,
              'Cette capsule ne concerne pas le droit.',
              'Seul le juge décide de toutes les règles.',
              'Aucun texte juridique ne s’applique ici.',
            ],
          }
        : undefined,
    }
  })

  const fromStatus: LegalFeedItem[] = statuses
    .filter((s) => s.active !== false && s.note?.trim())
    .map((s) => ({
      id: `s-${s.id}`,
      kind: 'status' as const,
      category: 'Story',
      title: 'Note juridique',
      hook: s.note.length > 80 ? `${s.note.slice(0, 77)}…` : s.note,
      content: s.note,
      audience: 'Tous publics' as const,
      likes: 0,
      comments: [],
      backgroundColor: s.backgroundColor,
      createdAt: s.dateCreated,
    }))

  return [...fromStatus, ...fromContenu].sort((a, b) => {
    const da = a.createdAt ? new Date(a.createdAt).getTime() : 0
    const db = b.createdAt ? new Date(b.createdAt).getTime() : 0
    if (da !== db) return db - da
    if (a.kind === 'status' && b.kind !== 'status') return -1
    if (b.kind === 'status' && a.kind !== 'status') return 1
    return 0
  })
}

/** @deprecated Prefer buildFeedFromBundles — conservé pour appels legacy. */
export function buildFeedFromApi(data: {
  contenus: ContenuBundle['contenu'][]
  statuses: StatusPost[]
  commentaires: Array<{ id: number; contenuId: number; userId: number; description: string; createdAt?: string }>
  likes: Array<{ id: number; contenuId: number; userId: number; like?: boolean }>
}): LegalFeedItem[] {
  const likeCountByContenu = new Map<number, number>()
  for (const like of data.likes) {
    if (like.like === false) continue
    likeCountByContenu.set(like.contenuId, (likeCountByContenu.get(like.contenuId) ?? 0) + 1)
  }
  const commentsByContenu = new Map<number, LegalComment[]>()
  for (const c of data.commentaires) {
    const list = commentsByContenu.get(c.contenuId) ?? []
    list.push({
      id: String(c.id),
      apiId: c.id,
      author: 'Utilisateur',
      text: c.description,
      createdAt: c.createdAt ?? new Date().toISOString(),
    })
    commentsByContenu.set(c.contenuId, list)
  }

  const fakeBundles: ContenuBundle[] = data.contenus.map((c) => ({
    contenu: c,
    commentaires: (commentsByContenu.get(c.id) ?? []).map((comment) => ({
      commentaire: {
        id: comment.apiId ?? Number(comment.id),
        contenuId: c.id,
        userId: 0,
        description: comment.text,
        createdAt: comment.createdAt,
      },
    })),
    likes: Array.from({ length: likeCountByContenu.get(c.id) ?? 0 }).map((_, i) => ({
      like: {
        id: i + 1,
        contenuId: c.id,
        like: true,
        userId: 0,
      },
    })),
  }))

  return buildFeedFromBundles(fakeBundles, data.statuses)
}
