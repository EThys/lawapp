import { apiGet, apiPost } from '@/api/http'
import { unwrapList, unwrapObject } from '@/utils/apiHelpers'
import type { Devise, OfferView } from '@/api/types'

export type OfferAudience = 'STUDENT' | 'TEACHER' | string

export interface TransactionRequest {
  /** Mobile Money : 12 chiffres `243XXXXXXXXX` (ex. `243854434602`). */
  phone: string
  deviseId: number
  offerId?: number
  audience?: string
}

export interface TransactionCardRequest {
  deviseId: number
  offerId?: number
  audience?: string
}

export interface ResponseTransaction {
  code?: string
  message?: string
  orderNumber?: string
  reference?: string
}

export interface ResponseTransactionCard {
  code?: string
  message?: string
  /** URL de paiement FlexPaie (redirection carte). */
  url?: string
  orderNumber?: string
  reference?: string
}

/** Extrait l’URL de redirection carte depuis les formes courantes de réponse backend / FlexPaie. */
export function extractCardPaymentUrl(raw: unknown): string | undefined {
  if (!raw) return undefined
  if (typeof raw === 'string') {
    const s = raw.trim()
    return /^https?:\/\//i.test(s) ? s : undefined
  }
  if (typeof raw !== 'object') return undefined

  const obj = raw as Record<string, unknown>
  const keys = [
    'url',
    'paymentUrl',
    'payment_url',
    'redirectUrl',
    'redirect_url',
    'link',
    'href',
    'approveUrl',
    'approve_url',
  ]

  for (const key of keys) {
    const val = obj[key]
    if (typeof val === 'string' && /^https?:\/\//i.test(val.trim())) {
      return val.trim()
    }
  }

  for (const nestedKey of ['data', 'result', 'payload', 'content', 'response', 'session']) {
    const nested = obj[nestedKey]
    const found = extractCardPaymentUrl(nested)
    if (found) return found
  }

  return undefined
}

function normalizeCardResponse(raw: unknown): ResponseTransactionCard {
  const root =
    raw && typeof raw === 'object'
      ? ((unwrapObject<Record<string, unknown>>(raw) as Record<string, unknown> | null) ??
        (raw as Record<string, unknown>))
      : {}
  const nested =
    root.data && typeof root.data === 'object'
      ? (root.data as Record<string, unknown>)
      : root

  const code =
    typeof nested.code === 'string' || typeof nested.code === 'number'
      ? String(nested.code)
      : typeof root.code === 'string' || typeof root.code === 'number'
        ? String(root.code)
        : undefined
  const message =
    typeof nested.message === 'string'
      ? nested.message
      : typeof root.message === 'string'
        ? root.message
        : undefined

  return {
    code,
    message,
    url: extractCardPaymentUrl(raw) ?? extractCardPaymentUrl(nested),
    orderNumber:
      typeof nested.orderNumber === 'string'
        ? nested.orderNumber
        : typeof root.orderNumber === 'string'
          ? root.orderNumber
          : undefined,
    reference:
      typeof nested.reference === 'string'
        ? nested.reference
        : typeof root.reference === 'string'
          ? root.reference
          : undefined,
  }
}

export interface Paiement {
  id?: number
  userId?: number
  reference?: string
  amount?: string
  devise?: string
  description?: string
  typePayment?: string
  status?: string
  dateCreated?: string
  dateUpdated?: string
  offerId?: number
  purpose?: string
}

export interface SubscriptionView {
  id?: number
  audience?: string
  source?: string
  offer?: OfferView
  startsAt?: string
  endsAt?: string
  status?: string
  active?: boolean
}

export interface SubscriptionStatus {
  subscriptionAmountUsd?: number
  lastPayment?: Paiement | null
  subscriptions?: SubscriptionView[]
  premium?: boolean
}

function normalizeOffer(raw: unknown): OfferView | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const id = typeof o.id === 'number' ? o.id : Number(o.id)
  if (!Number.isFinite(id)) return null
  return {
    id,
    code: typeof o.code === 'string' ? o.code : undefined,
    name: typeof o.name === 'string' ? o.name : undefined,
    audience: typeof o.audience === 'string' ? o.audience : undefined,
    priceUsd:
      typeof o.priceUsd === 'number'
        ? o.priceUsd
        : typeof o.priceUsd === 'string'
          ? Number(o.priceUsd)
          : undefined,
    durationMonths:
      typeof o.durationMonths === 'number'
        ? o.durationMonths
        : typeof o.durationMonths === 'string'
          ? Number(o.durationMonths)
          : undefined,
    description: typeof o.description === 'string' ? o.description : undefined,
  }
}

function normalizeDevise(raw: unknown): Devise | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const id = typeof o.id === 'number' ? o.id : Number(o.id)
  if (!Number.isFinite(id)) return null
  return {
    id,
    name: typeof o.name === 'string' ? o.name : undefined,
    code: typeof o.code === 'string' ? o.code : undefined,
    tauxLocal:
      typeof o.tauxLocal === 'number'
        ? o.tauxLocal
        : typeof o.tauxLocal === 'string'
          ? Number(o.tauxLocal)
          : undefined,
  }
}

function normalizePaiement(raw: unknown): Paiement | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const idRaw = o.id
  const id = typeof idRaw === 'number' ? idRaw : idRaw != null ? Number(idRaw) : undefined
  return {
    id: Number.isFinite(id) ? id : undefined,
    userId: typeof o.userId === 'number' ? o.userId : undefined,
    reference: typeof o.reference === 'string' ? o.reference : undefined,
    amount: typeof o.amount === 'string' ? o.amount : o.amount != null ? String(o.amount) : undefined,
    devise: typeof o.devise === 'string' ? o.devise : undefined,
    description: typeof o.description === 'string' ? o.description : undefined,
    typePayment: typeof o.typePayment === 'string' ? o.typePayment : undefined,
    status: typeof o.status === 'string' ? o.status : undefined,
    dateCreated: typeof o.dateCreated === 'string' ? o.dateCreated : undefined,
    dateUpdated: typeof o.dateUpdated === 'string' ? o.dateUpdated : undefined,
    offerId:
      typeof o.offerId === 'number'
        ? o.offerId
        : o.offerId != null
          ? Number(o.offerId)
          : undefined,
    purpose: typeof o.purpose === 'string' ? o.purpose : undefined,
  }
}

function normalizeSubscriptionStatus(raw: unknown): SubscriptionStatus {
  const root =
    raw && typeof raw === 'object'
      ? ((unwrapObject<Record<string, unknown>>(raw) as Record<string, unknown> | null) ??
        (raw as Record<string, unknown>))
      : {}
  const last = normalizePaiement(root.lastPayment)
  const subsRaw = Array.isArray(root.subscriptions) ? root.subscriptions : []
  const subscriptions: SubscriptionView[] = []
  for (const s of subsRaw) {
    if (!s || typeof s !== 'object') continue
    const o = s as Record<string, unknown>
    const offer = normalizeOffer(o.offer)
    subscriptions.push({
      id: typeof o.id === 'number' ? o.id : undefined,
      audience: typeof o.audience === 'string' ? o.audience : undefined,
      source: typeof o.source === 'string' ? o.source : undefined,
      offer: offer ?? undefined,
      startsAt: typeof o.startsAt === 'string' ? o.startsAt : undefined,
      endsAt: typeof o.endsAt === 'string' ? o.endsAt : undefined,
      status: typeof o.status === 'string' ? o.status : undefined,
      active: typeof o.active === 'boolean' ? o.active : undefined,
    })
  }

  return {
    subscriptionAmountUsd:
      typeof root.subscriptionAmountUsd === 'number' ? root.subscriptionAmountUsd : undefined,
    lastPayment: last,
    subscriptions,
    premium: typeof root.premium === 'boolean' ? root.premium : undefined,
  }
}

/** Interprétation du statut paiement (callback opérateur → backend). */
export type PaymentOutcome = 'pending' | 'success' | 'failed' | 'unknown'

export function interpretPaymentStatus(status?: string | null): PaymentOutcome {
  if (!status?.trim()) return 'unknown'
  const s = status.trim().toLowerCase()
  if (
    /^(0|success|succeeded|successful|paid|completed|complete|ok|valide|valid[eé]|r[eé]ussi|approve|approved|done)$/i.test(
      s,
    ) ||
    /succ[eè]s|r[eé]ussi|pay[eé]|approuv|complet/i.test(s)
  ) {
    return 'success'
  }
  if (
    /fail|refus|reject|cancel|annul|error|erreur|insuffisant|decline|expir|timeout|abort|ko|1\b/i.test(
      s,
    )
  ) {
    return 'failed'
  }
  if (/pend|wait|attente|process|init|en.?cours|progress|submitted/i.test(s)) {
    return 'pending'
  }
  return 'unknown'
}

/** GET /api/v1/public/payment/offers */
export async function listPaymentOffers(audience?: OfferAudience): Promise<OfferView[]> {
  const q =
    audience && audience.trim()
      ? `?audience=${encodeURIComponent(audience.trim())}`
      : ''
  const data = await apiGet<unknown>(`public/payment/offers${q}`, true)
  return unwrapList<unknown>(data)
    .map(normalizeOffer)
    .filter((o): o is OfferView => o != null)
    .sort((a, b) => (a.priceUsd ?? 0) - (b.priceUsd ?? 0))
}

/** GET /api/v1/public/payment/devises */
export async function listPaymentDevises(): Promise<Devise[]> {
  const data = await apiGet<unknown>('public/payment/devises', true)
  return unwrapList<unknown>(data)
    .map(normalizeDevise)
    .filter((d): d is Devise => d != null)
}

/** POST /api/v1/protected/payment/subscription - abonnement mobile money. */
export async function subscribeWithMobileMoney(
  payload: TransactionRequest,
): Promise<ResponseTransaction> {
  const data = await apiPost<unknown>('protected/payment/subscription', payload)
  return (unwrapObject<ResponseTransaction>(data) ??
    (data as ResponseTransaction) ??
    {}) as ResponseTransaction
}

/** POST /api/v1/protected/payment/card - abonnement carte (URL FlexPaie). */
export async function subscribeWithCard(
  payload: TransactionCardRequest,
): Promise<ResponseTransactionCard> {
  const data = await apiPost<unknown>('protected/payment/card', payload)
  return normalizeCardResponse(data)
}

/** GET /api/v1/protected/payment/subscription/status */
export async function getSubscriptionStatus(): Promise<SubscriptionStatus> {
  const data = await apiGet<unknown>('protected/payment/subscription/status')
  return normalizeSubscriptionStatus(data)
}

/** GET /api/v1/protected/payment/history */
export async function getPaymentHistory(): Promise<Paiement[]> {
  const data = await apiGet<unknown>('protected/payment/history')
  const list = unwrapList<unknown>(data)
  if (list.length) {
    return list.map(normalizePaiement).filter((p): p is Paiement => p != null)
  }
  // Parfois { payment: [...] } ou { data: { payment: [...] } }
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>
    for (const val of Object.values(obj)) {
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        const nested = val as Record<string, unknown>
        if (Array.isArray(nested.payment)) {
          return nested.payment.map(normalizePaiement).filter((p): p is Paiement => p != null)
        }
      }
      if (Array.isArray(val) && val[0] && typeof val[0] === 'object' && 'status' in (val[0] as object)) {
        return val.map(normalizePaiement).filter((p): p is Paiement => p != null)
      }
    }
  }
  return []
}
