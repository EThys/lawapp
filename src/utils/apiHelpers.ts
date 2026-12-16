const LIST_KEYS = [
  'session',
  'evaluations',
  'submissions',
  'content',
  'items',
  'results',
  'data',
  'list',
] as const

export function unwrapList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data
  if (!data || typeof data !== 'object') return []

  const obj = data as Record<string, unknown>

  for (const key of LIST_KEYS) {
    const val = obj[key]
    if (Array.isArray(val)) return val as T[]
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      const nested = unwrapList<T>(val)
      if (nested.length) return nested
    }
  }

  for (const val of Object.values(obj)) {
    if (Array.isArray(val)) return val as T[]
  }
  return []
}

export function unwrapObject<T>(data: unknown): T | null {
  if (!data || typeof data !== 'object') return null
  const obj = data as Record<string, unknown>
  if ('id' in obj) return obj as T
  for (const val of Object.values(obj)) {
    if (val && typeof val === 'object' && 'id' in (val as object)) return val as T
  }
  return obj as T
}
