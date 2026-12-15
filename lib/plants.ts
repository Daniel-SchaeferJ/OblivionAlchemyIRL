import raw from '@/data/plants.json'

export type MatchType = 'looks' | 'qualities'

export interface RealCounterpart {
  commonName: string
  scientificName: string
  wikipediaTitle: string
  wikipediaUrl: string
  image: string
  imageWidth: number | null
  imageHeight: number | null
  credit: string
  looksMatch: string
  qualitiesMatch: string
  matchTypes: MatchType[]
}

export interface Plant {
  slug: string
  name: string
  effects: string[]
  weight: number
  value: number
  description: string
  page: string
  icon: string
  real: RealCounterpart
}

export const PLANTS: Plant[] = raw as Plant[]

export const EFFECTS: { name: string; count: number }[] = (() => {
  const counts = new Map<string, number>()
  for (const plant of PLANTS) {
    for (const effect of plant.effects) {
      counts.set(effect, (counts.get(effect) ?? 0) + 1)
    }
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
})()

/** Semantic colour tone for an alchemy effect, used for the little effect dots. */
export function effectTone(effect: string): string {
  const e = effect.toLowerCase()
  if (e.startsWith('restore')) return 'border-emerald-400/25 bg-emerald-400/10 text-emerald-100'
  if (e.startsWith('damage') || e.startsWith('drain') || e.startsWith('absorb'))
    return 'border-rose-400/25 bg-rose-400/10 text-rose-100'
  if (e.startsWith('fortify')) return 'border-sky-400/25 bg-sky-400/10 text-sky-100'
  if (e.startsWith('resist')) return 'border-amber-400/25 bg-amber-400/10 text-amber-100'
  if (e.includes('shield')) return 'border-cyan-400/25 bg-cyan-400/10 text-cyan-100'
  return 'border-violet-400/25 bg-violet-400/10 text-violet-100'
}
