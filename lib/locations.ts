import locationData from '@/data/ingredient-locations.json'
import { PLANTS, type Plant } from '@/lib/plants'

export type LocationKind =
  | 'region'
  | 'settlement'
  | 'landmark'
  | 'dungeon'
  | 'vendor'
  | 'container'
  | 'planar'

export interface IngredientLocation {
  name: string
  kind: LocationKind
  notes: string
  /** Map positions as [x, y] percentages of the Cyrodiil map image (0–100). */
  points?: number[][]
}

export interface IngredientLocations {
  slug: string
  name: string
  harvestable: boolean
  summary: string
  /** Standard Cyrodiil region names where the ingredient grows in the wild. */
  regions: string[]
  locations: IngredientLocation[]
  /** High-concentration cell centres from the wiki, as [x, y] percentages. */
  hotspots?: number[][]
  sources: string[]
}

export interface LocationsInfo extends IngredientLocations {
  plant: Plant
}

/** Natural size of public/images/cyrodiil-map.webp, used as the SVG viewBox. */
export const MAP_WIDTH = 900
export const MAP_HEIGHT = 735

export const MAP_IMAGE = '/images/cyrodiil-map.webp'

export interface MapRegion {
  /** Label anchor in map pixels (900×735 viewBox). */
  label: [number, number]
  /** Rough highlight polygon in map pixels. */
  polygon: string
}

/**
 * Approximate region outlines overlaid on the UESP Cyrodiil map. These are intentionally
 * soft, hand-tuned blobs: they show the general area of a region rather than exact borders.
 */
export const MAP_REGIONS: Record<string, MapRegion> = {
  'Gold Coast': {
    label: [140, 420],
    polygon: 'M 38 392 L 78 330 L 150 308 L 235 330 L 250 388 L 228 452 L 168 486 L 98 470 L 55 445 Z',
  },
  'Colovian Highlands': {
    label: [200, 248],
    polygon: 'M 88 318 L 130 230 L 205 168 L 292 165 L 326 222 L 312 294 L 238 332 L 154 336 Z',
  },
  'West Weald': {
    label: [388, 402],
    polygon: 'M 228 340 L 322 322 L 430 326 L 522 350 L 562 395 L 548 440 L 462 450 L 360 462 L 270 438 L 238 392 Z',
  },
  'Great Forest': {
    label: [372, 222],
    polygon: 'M 262 236 L 298 150 L 360 108 L 446 112 L 470 190 L 456 282 L 386 316 L 302 300 Z',
  },
  'Jerall Mountains': {
    label: [470, 68],
    polygon: 'M 286 148 L 326 68 L 424 34 L 558 32 L 642 82 L 616 134 L 524 148 L 430 138 L 340 152 Z',
  },
  Heartlands: {
    label: [510, 202],
    polygon: 'M 414 172 L 498 142 L 600 160 L 620 250 L 590 322 L 500 336 L 422 302 L 396 232 Z',
  },
  'Valus Mountains': {
    label: [748, 154],
    polygon: 'M 632 130 L 690 74 L 790 80 L 856 170 L 840 262 L 760 262 L 682 232 L 642 182 Z',
  },
  'Nibenay Basin': {
    label: [692, 336],
    polygon: 'M 592 252 L 660 220 L 760 250 L 802 342 L 772 432 L 692 442 L 622 402 L 582 332 Z',
  },
  'Nibenay Valley': {
    label: [522, 388],
    polygon: 'M 452 330 L 560 328 L 592 400 L 582 500 L 522 532 L 462 482 L 440 400 Z',
  },
  Blackwood: {
    label: [700, 585],
    polygon: 'M 592 490 L 650 450 L 740 460 L 800 540 L 790 640 L 740 692 L 650 692 L 600 622 L 562 552 Z',
  },
}

export const LOCATION_KIND_ORDER: LocationKind[] = [
  'planar',
  'region',
  'settlement',
  'landmark',
  'dungeon',
  'container',
  'vendor',
]

export const LOCATION_KIND_LABEL: Record<LocationKind, string> = {
  planar: 'Planes of Oblivion',
  region: 'Regions',
  settlement: 'Settlements',
  landmark: 'Landmarks',
  dungeon: 'Dungeons',
  container: 'Containers & interiors',
  vendor: 'Vendors',
}

const bySlug = new Map(
  (locationData as unknown as IngredientLocations[]).map((entry) => [entry.slug, entry]),
)
const plantBySlug = new Map(PLANTS.map((plant) => [plant.slug, plant]))
const infoCache = new Map<string, LocationsInfo | undefined>()

/** Map locations and harvesting notes for an Oblivion ingredient. */
export function getLocations(slug: string): LocationsInfo | undefined {
  if (infoCache.has(slug)) return infoCache.get(slug)
  const plant = plantBySlug.get(slug)
  const entry = bySlug.get(slug)
  if (!plant || !entry) {
    infoCache.set(slug, undefined)
    return undefined
  }
  const info: LocationsInfo = {
    ...entry,
    regions: Array.isArray(entry.regions) ? entry.regions : [],
    locations: Array.isArray(entry.locations) ? entry.locations : [],
    hotspots: Array.isArray(entry.hotspots) ? entry.hotspots : [],
    sources: Array.isArray(entry.sources) ? entry.sources : [],
    plant,
  }
  infoCache.set(slug, info)
  return info
}
