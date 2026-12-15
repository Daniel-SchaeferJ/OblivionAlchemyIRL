import potionData from '@/data/potions.json'
import { PLANTS, type Plant } from '@/lib/plants'

export interface PotionEffectMeta {
  potionName: string
  description: string
  category: string
}

export interface PotionPartner {
  slug: string
  name: string
  icon: string
  effects: string[]
}

export interface IngredientPotion extends PotionEffectMeta {
  effect: string
  partners: PotionPartner[]
  partnerCount: number
  canCombine: boolean
  examplePartner: PotionPartner | null
}

export interface IngredientPotionInfo {
  plant: Plant
  potions: IngredientPotion[]
  totalPotions: number
  combineCount: number
  uniqueCount: number
  hasAnyPartner: boolean
}

const plantBySlug = new Map(PLANTS.map((plant) => [plant.slug, plant]))
const effectMeta = potionData.effects as Record<string, PotionEffectMeta>

export const POTION_SOURCE = potionData.source
export const POTION_NOTES = potionData.notes

/**
 * In Oblivion a potion effect comes from any effect shared by at least two ingredients,
 * so an ingredient's compatible partners are simply every other plant that has the same effect.
 */
function partnersFor(plant: Plant, effect: string): PotionPartner[] {
  const partners: PotionPartner[] = []
  for (const candidate of PLANTS) {
    if (candidate.slug === plant.slug) continue
    if (!candidate.effects.includes(effect)) continue
    partners.push({
      slug: candidate.slug,
      name: candidate.name,
      icon: candidate.icon,
      effects: candidate.effects,
    })
  }
  return partners
}

const infoCache = new Map<string, IngredientPotionInfo | undefined>()

/** All potion effects an ingredient can contribute to, with compatible flora partners. */
export function getPotionInfo(slug: string): IngredientPotionInfo | undefined {
  if (infoCache.has(slug)) return infoCache.get(slug)
  const plant = plantBySlug.get(slug)
  if (!plant) {
    infoCache.set(slug, undefined)
    return undefined
  }

  const potions: IngredientPotion[] = plant.effects.map((effect) => {
    const meta = effectMeta[effect] ?? {
      potionName: `Potion of ${effect}`,
      description: '',
      category: 'Other',
    }
    const partners = partnersFor(plant, effect)
    return {
      effect,
      potionName: meta.potionName,
      description: meta.description,
      category: meta.category,
      partners,
      partnerCount: partners.length,
      canCombine: partners.length > 0,
      examplePartner: partners[0] ?? null,
    }
  })

  const info: IngredientPotionInfo = {
    plant,
    potions,
    totalPotions: potions.length,
    combineCount: potions.filter((potion) => potion.canCombine).length,
    uniqueCount: potions.filter((potion) => !potion.canCombine).length,
    hasAnyPartner: potions.some((potion) => potion.canCombine),
  }
  infoCache.set(slug, info)
  return info
}
