const FLIPPED_KEY = 'oblivion-alchemy-flipped-v1'

/** Slugs of cards the visitor has flipped, persisted so revisited cards render flipped instantly. */
export function readCachedFlips(): Set<string> {
  if (typeof window === 'undefined') return new Set()
  try {
    const raw = window.localStorage.getItem(FLIPPED_KEY)
    if (!raw) return new Set()
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((v): v is string => typeof v === 'string'))
  } catch {
    return new Set()
  }
}

export function writeCachedFlip(slug: string, flipped: boolean): void {
  if (typeof window === 'undefined') return
  try {
    const current = readCachedFlips()
    if (flipped) current.add(slug)
    else current.delete(slug)
    window.localStorage.setItem(FLIPPED_KEY, JSON.stringify([...current]))
  } catch {
    // Storage can be full or disabled; the card still works for this session.
  }
}

/**
 * Warm the browser's HTTP cache for a card's real-world image (and decode it) so the
 * flip reveals the photo immediately instead of fetching it on click.
 */
export function preloadRealImage(src: string): void {
  if (typeof window === 'undefined') return
  const img = new Image()
  img.decoding = 'async'
  img.src = src
  if (typeof img.decode === 'function') {
    img.decode().catch(() => {})
  }
}
