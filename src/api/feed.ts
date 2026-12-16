import { apiGet, apiPost } from '@/api/client'
import type {
  ContenuEntity,
  StatusPost,
  CommentaireContenuEntity,
  LikeContenusEntity,
  CategorieEntity,
} from '@/api/types'
import { unwrapList } from '@/utils/apiHelpers'

/** Utilisateur embarqué dans les bundles contenu / commentaire / like. */
export interface FeedUserSnippet {
  userId: number
  email?: string
  username?: string
  firstName?: string
  lastName?: string
  image?: string | null
  images?: string | null
  isPartner?: boolean
  is_partner?: boolean
}

export interface ContenuBundle {
  contenu: ContenuEntity
  typeContenu?: { id: number; name?: string }
  scope?: Array<{ id: number; name?: string }>
  user?: FeedUserSnippet
  commentaires: Array<{
    commentaire: CommentaireContenuEntity
    user?: FeedUserSnippet
  }>
  likes: Array<{
    like: LikeContenusEntity
    user?: FeedUserSnippet
  }>
}

function asRecord(raw: unknown): Record<string, unknown> | null {
  return raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null
}

function asNumber(raw: unknown): number | null {
  const n = typeof raw === 'number' ? raw : Number(raw)
  return Number.isFinite(n) ? n : null
}

function parseContenu(raw: unknown): ContenuEntity | null {
  const o = asRecord(raw)
  if (!o) return null
  const nested = asRecord(o.contenu)
  const src = nested ?? o
  const id = asNumber(src.id)
  if (id == null) return null
  const title =
    (typeof src.title === 'string' && src.title) ||
    (typeof src.titre === 'string' && src.titre) ||
    ''
  if (!title) return null
  const active = src.active !== false && src.isActive !== false
  if (!active) return null
  return {
    id,
    userId: asNumber(src.userId) ?? undefined,
    typeContenuId: asNumber(src.typeContenuId) ?? undefined,
    title,
    description: typeof src.description === 'string' ? src.description : undefined,
    fileContent: typeof src.fileContent === 'string' ? src.fileContent : undefined,
    createdAt: typeof src.createdAt === 'string' ? src.createdAt : undefined,
    active: true,
    isActive: true,
    is_interactive: src.is_interactive === true || src.isInteractive === true,
    isInteractive: src.is_interactive === true || src.isInteractive === true,
  }
}

function parseUser(raw: unknown): FeedUserSnippet | undefined {
  const o = asRecord(raw)
  if (!o) return undefined
  const userId = asNumber(o.userId)
  if (userId == null) return undefined
  return {
    userId,
    email: typeof o.email === 'string' ? o.email : undefined,
    username: typeof o.username === 'string' ? o.username : undefined,
    firstName: typeof o.firstName === 'string' ? o.firstName : undefined,
    lastName: typeof o.lastName === 'string' ? o.lastName : undefined,
    image: (o.image as string | null | undefined) ?? null,
    images: (o.images as string | null | undefined) ?? null,
    isPartner: o.isPartner === true || o.is_partner === true,
    is_partner: o.isPartner === true || o.is_partner === true,
  }
}

function parseCommentEntry(raw: unknown): ContenuBundle['commentaires'][number] | null {
  const o = asRecord(raw)
  if (!o) return null
  const nested = asRecord(o.commentaire) ?? o
  const id = asNumber(nested.id)
  const contenuId = asNumber(nested.contenuId)
  const userId = asNumber(nested.userId)
  const description = typeof nested.description === 'string' ? nested.description : ''
  if (id == null || contenuId == null || userId == null || !description) return null
  if (nested.active === false || nested.isActive === false) return null
  return {
    commentaire: {
      id,
      contenuId,
      userId,
      description,
      createdAt: typeof nested.createdAt === 'string' ? nested.createdAt : undefined,
      active: true,
    },
    user: parseUser(o.user),
  }
}

function parseLikeEntry(raw: unknown): ContenuBundle['likes'][number] | null {
  const o = asRecord(raw)
  if (!o) return null
  const nested = asRecord(o.like) ?? o
  const id = asNumber(nested.id)
  const contenuId = asNumber(nested.contenuId)
  const userId = asNumber(nested.userId)
  if (id == null || contenuId == null || userId == null) return null
  if (nested.like === false) return null
  if (nested.active === false || nested.isActive === false) return null
  return {
    like: {
      id,
      contenuId,
      like: true,
      userId,
      createdAt: typeof nested.createdAt === 'string' ? nested.createdAt : undefined,
      active: true,
    },
    user: parseUser(o.user),
  }
}

/** Parse la réponse `GET .../contenu` → bundles avec likes & commentaires embarqués. */
export function parseContenuBundles(data: unknown): ContenuBundle[] {
  const rows = unwrapList<unknown>(data)
  const out: ContenuBundle[] = []

  for (const row of rows) {
    const o = asRecord(row)
    if (!o) continue
    const contenu = parseContenu(o.contenu ?? o)
    if (!contenu) continue

    const typeRaw = asRecord(o.typeContenu)
    const typeContenu = typeRaw
      ? { id: asNumber(typeRaw.id) ?? 0, name: typeof typeRaw.name === 'string' ? typeRaw.name : undefined }
      : undefined

    const commentaires = Array.isArray(o.commentaires)
      ? o.commentaires.map(parseCommentEntry).filter((c): c is NonNullable<typeof c> => Boolean(c))
      : []

    const likes = Array.isArray(o.likes)
      ? o.likes.map(parseLikeEntry).filter((l): l is NonNullable<typeof l> => Boolean(l))
      : []

    out.push({
      contenu,
      typeContenu: typeContenu?.id ? typeContenu : undefined,
      user: parseUser(o.user),
      commentaires,
      likes,
    })
  }

  return out
}

/** GET public (puis fallbacks) — source principale du fil. */
export async function listContenuBundles(): Promise<ContenuBundle[]> {
  const attempts: Array<{ path: string; skipAuth: boolean }> = [
    { path: 'public/contenu', skipAuth: true },
    { path: 'protected/contenu', skipAuth: false },
    { path: 'private/contenu', skipAuth: false },
  ]
  let lastError: unknown
  for (const { path, skipAuth } of attempts) {
    try {
      const data = await apiGet<unknown>(path, skipAuth)
      const bundles = parseContenuBundles(data)
      if (bundles.length > 0 || path.startsWith('private')) return bundles
    } catch (e) {
      lastError = e
    }
  }
  if (lastError) throw lastError
  return []
}

/** Liste plate (rétrocompat). */
export async function listContenus(): Promise<ContenuEntity[]> {
  const bundles = await listContenuBundles()
  return bundles.map((b) => b.contenu)
}

export async function listStatuses(): Promise<StatusPost[]> {
  try {
    const data = await apiGet<unknown>('protected/status')
    return unwrapList<StatusPost>(data).filter((s) => s && s.active !== false && Boolean(s.note?.trim()))
  } catch {
    return []
  }
}

export async function listCommentaires(): Promise<CommentaireContenuEntity[]> {
  const attempts = ['protected/commentaire', 'private/commentaire', 'public/commentaire'] as const
  for (const path of attempts) {
    try {
      const data = await apiGet<unknown>(path, path.startsWith('public'))
      const rows = unwrapList<unknown>(data)
      const out: CommentaireContenuEntity[] = []
      for (const row of rows) {
        const parsed = parseCommentEntry(row)
        if (parsed) out.push(parsed.commentaire)
      }
      if (out.length || path.startsWith('private')) return out
    } catch {
      /* try next */
    }
  }
  return []
}

export async function listLikes(): Promise<LikeContenusEntity[]> {
  const attempts = ['protected/like', 'private/like', 'public/like'] as const
  for (const path of attempts) {
    try {
      const data = await apiGet<unknown>(path, path.startsWith('public'))
      const rows = unwrapList<unknown>(data)
      const out: LikeContenusEntity[] = []
      for (const row of rows) {
        const parsed = parseLikeEntry(row)
        if (parsed) out.push(parsed.like)
      }
      if (out.length || path.startsWith('private')) return out
    } catch {
      /* try next */
    }
  }
  return []
}

export async function listCategories(): Promise<CategorieEntity[]> {
  const data = await apiGet<unknown>('protected/categorie')
  return unwrapList<CategorieEntity>(data)
}

/** POST /api/v1/private/like — toggle like (JWT recommandé). */
export async function createLike(contenuId: number, userId: number): Promise<unknown> {
  return apiPost('private/like', { contenuId, userId })
}

/** POST /api/v1/private/commentaire */
export async function createCommentaire(
  contenuId: number,
  userId: number,
  description: string,
): Promise<unknown> {
  return apiPost('private/commentaire', { contenuId, userId, description })
}

/**
 * POST multipart `/api/v1/private/contenu` — publication capsule (JWT requis).
 * Champs : userId, title, description, typeContenuId, scope [, fileContent].
 */
export async function createContenu(fields: {
  userId: number
  title: string
  description: string
  typeContenuId: number
  scope: number
  is_interactive?: boolean
  file?: File | null
}): Promise<unknown> {
  const { httpFetch } = await import('@/api/http')
  const { apiPath } = await import('@/config/api')

  const form = new FormData()
  form.append('userId', String(fields.userId))
  form.append('title', fields.title)
  form.append('description', fields.description)
  form.append('typeContenuId', String(fields.typeContenuId))
  form.append('scope', String(fields.scope))
  form.append('is_interactive', fields.is_interactive ? 'true' : 'false')
  form.append('isInteractive', fields.is_interactive ? 'true' : 'false')
  if (fields.file) form.append('fileContent', fields.file)

  return httpFetch(apiPath('private/contenu'), { method: 'POST', body: form })
}
