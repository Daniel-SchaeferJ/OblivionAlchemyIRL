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

/** All potion effects an ingredient can contribute to, with compatible flora partners. */
export function getPotionInfo(slug: string): IngredientPotionInfo | undefined {
  const plant = plantBySlug.get(slug)
  const recipe = potionData.ingredients[slug as keyof typeof potionData.ingredients] as
    | { name: string; potions: { effect: string; partners: string[] }[] }
    | undefined
  if (!plant || !recipe) return undefined

  const potions: IngredientPotion[] = recipe.potions.map((entry) => {
    const meta = effectMeta[entry.effect] ?? {
      potionName: `Potion of ${entry.effect}`,
      description: '',
      category: 'Other',
    }
    const partners: PotionPartner[] = entry.partners
      .map((partnerSlug) => plantBySlug.get(partnerSlug))
      .filter((partner): partner is Plant => Boolean(partner))
      .map((partner) => ({
        slug: partner.slug,
        name: partner.name,
        icon: partner.icon,
        effects: partner.effects,
      }))
    return {
      effect: entry.effect,
      potionName: meta.potionName,
      description: meta.description,
      category: meta.category,
      partners,
      partnerCount: partners.length,
      canCombine: partners.length > 0,
      examplePartner: partners[0] ?? null,
    }
  })

  return {
    plant,
    potions,
    totalPotions: potions.length,
    combineCount: potions.filter((potion) => potion.canCombine).length,
    uniqueCount: potions.filter((potion) => !potion.canCombine).length,
    hasAnyPartner: potions.some((potion) => potion.canCombine),
  }
}
