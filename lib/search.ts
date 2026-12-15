import type { Plant } from '@/lib/plants'

/** Lowercase, strip diacritics/punctuation and collapse whitespace. */
export function normalizeText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** Levenshtein distance, short-circuiting once it exceeds `max`. */
function boundedLevenshtein(a: string, b: string, max: number): number {
  if (a === b) return 0
  if (a.length === 0) return b.length
  if (b.length === 0) return a.length
  if (Math.abs(a.length - b.length) > max) return max + 1

  let prev = new Array<number>(b.length + 1)
  let curr = new Array<number>(b.length + 1)
  for (let j = 0; j <= b.length; j++) prev[j] = j

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i
    let rowMin = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      const v = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
      curr[j] = v
      if (v < rowMin) rowMin = v
    }
    // No downstream row can drop below this row's minimum.
    if (rowMin > max) return max + 1
    const swap = prev
    prev = curr
    curr = swap
  }
  return prev[b.length]
}

/** How well a single query token matches one field. Returns 0..1. */
function tokenFieldScore(token: string, fieldText: string, fieldTokens: string[]): number {
  if (fieldText === token) return 1
  if (fieldTokens.includes(token)) return 0.98
  if (fieldTokens.some((t) => t.startsWith(token))) return 0.93
  if (fieldText.startsWith(token)) return 0.9
  if (fieldText.includes(token)) return 0.84
  if (fieldTokens.some((t) => t.includes(token))) return 0.8

  // Typo tolerance: 1 edit for short words, 2 for longer ones.
  const maxEdits = token.length >= 7 ? 2 : token.length >= 4 ? 1 : 0
  if (maxEdits > 0) {
    let best = maxEdits + 1
    for (const fieldToken of fieldTokens) {
      if (Math.abs(fieldToken.length - token.length) > maxEdits) continue
      const d = boundedLevenshtein(token, fieldToken, maxEdits)
      if (d < best) best = d
    }
    if (best <= maxEdits) return Math.max(0.5, 0.78 - best * 0.14)
  }
  return 0
}

const FIELD_WEIGHTS: { get: (plant: Plant) => string[]; weight: number }[] = [
  { get: (p) => [p.name], weight: 10 },
  { get: (p) => [p.real.commonName], weight: 8 },
  { get: (p) => [p.real.scientificName], weight: 7 },
  { get: (p) => p.effects, weight: 6 },
  { get: (p) => [p.description, p.real.looksMatch, p.real.qualitiesMatch], weight: 3 },
]

/** Relevance score for a plant against a non-empty query. 0 means no match. */
export function scorePlant(plant: Plant, query: string): number {
  const normalizedQuery = normalizeText(query)
  if (!normalizedQuery) return 0

  const tokens = normalizedQuery.split(' ').filter(Boolean)
  const fields = FIELD_WEIGHTS.map(({ get, weight }) => ({
    texts: get(plant).map(normalizeText),
    tokenLists: get(plant).map((v) => normalizeText(v).split(' ').filter(Boolean)),
    weight,
  }))

  let total = 0
  for (const token of tokens) {
    let best = 0
    for (const field of fields) {
      for (let i = 0; i < field.texts.length; i++) {
        const s = tokenFieldScore(token, field.texts[i], field.tokenLists[i]) * field.weight
        if (s > best) best = s
      }
    }
    // Every query token must match somewhere (AND semantics).
    if (best === 0) return 0
    total += best
  }

  // Small boost when the whole phrase appears verbatim in a primary field.
  const primary = [plant.name, plant.real.commonName, plant.real.scientificName].map(normalizeText)
  if (primary.some((t) => t.includes(normalizedQuery))) total += 2

  return total
}

/**
 * Fuzzy, typo-tolerant search across names, effects and descriptions.
 * Returns matching plants sorted by relevance (ties broken alphabetically).
 */
export function searchPlants(plants: Plant[], query: string): Plant[] {
  const normalized = normalizeText(query)
  if (!normalized) return plants
  return plants
    .map((plant) => ({ plant, score: scorePlant(plant, query) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.plant.name.localeCompare(b.plant.name))
    .map((entry) => entry.plant)
}
