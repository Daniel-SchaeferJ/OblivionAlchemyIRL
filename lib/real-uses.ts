import realUsesData from '@/data/real-uses.json'
import { PLANTS, type Plant } from '@/lib/plants'

export type RealUseCategory =
  | 'Culinary'
  | 'Herbal & traditional'
  | 'Fragrance'
  | 'Dye & craft'
  | 'Industrial'
  | 'Ornamental'
  | 'Other'

export interface RealUse {
  name: string
  category: RealUseCategory
  description: string
}

export interface RealIngredientUses {
  commonName: string
  scientificName: string
  summary: string
  uses: RealUse[]
  traditionalPotions: string
  safety: string
  sources: string[]
}

export interface RealUsesInfo extends RealIngredientUses {
  plant: Plant
}

const plantBySlug = new Map(PLANTS.map((plant) => [plant.slug, plant]))
const ingredients = realUsesData.ingredients as Record<string, RealIngredientUses>

export const REAL_USES_DISCLAIMER = realUsesData.disclaimer

const infoCache = new Map<string, RealUsesInfo | undefined>()

/** Real-world usages and preparations of an ingredient's real-life counterpart. */
export function getRealUses(slug: string): RealUsesInfo | undefined {
  if (infoCache.has(slug)) return infoCache.get(slug)
  const plant = plantBySlug.get(slug)
  const entry = ingredients[slug]
  if (!plant || !entry) {
    infoCache.set(slug, undefined)
    return undefined
  }
  const info: RealUsesInfo = {
    ...entry,
    // Guard against unexpected/missing fields in the data file.
    uses: Array.isArray(entry.uses) ? entry.uses : [],
    sources: Array.isArray(entry.sources) ? entry.sources : [],
    plant,
  }
  infoCache.set(slug, info)
  return info
}

/** Tailwind pill colours for a real-world use category. */
export function categoryTone(category: string): string {
  switch (category) {
    case 'Culinary':
      return 'border-emerald-400/30 bg-emerald-400/10 text-emerald-100'
    case 'Herbal & traditional':
      return 'border-moss/40 bg-moss/15 text-moss-light'
    case 'Fragrance':
      return 'border-rose-300/35 bg-rose-400/10 text-rose-100'
    case 'Dye & craft':
      return 'border-violet-400/35 bg-violet-400/10 text-violet-100'
    case 'Industrial':
      return 'border-sky-400/30 bg-sky-400/10 text-sky-100'
    case 'Ornamental':
      return 'border-gold/35 bg-gold/10 text-gold-light'
    default:
      return 'border-white/15 bg-white/[0.05] text-parchment/80'
  }
}
