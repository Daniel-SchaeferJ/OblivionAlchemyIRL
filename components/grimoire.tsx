'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { EFFECTS, PLANTS } from '@/lib/plants'
import { searchPlants } from '@/lib/search'
import { useAuth } from '@/components/auth-context'
import { PlantCard, type PotionsSide } from '@/components/plant-card'
import { PotionDialog } from '@/components/potion-dialog'
import { MapDialog } from '@/components/map-dialog'

export function Grimoire() {
  const { user, favorites, favoritesLoading, openAuth } = useAuth()
  const [query, setQuery] = useState('')
  const [effect, setEffect] = useState('')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [potionView, setPotionView] = useState<{ slug: string; side: PotionsSide } | null>(null)
  const [mapSlug, setMapSlug] = useState<string | null>(null)
  const openPotions = useCallback((slug: string, side: PotionsSide) => setPotionView({ slug, side }), [])
  const closePotions = useCallback(() => setPotionView(null), [])
  const openMap = useCallback((slug: string) => setMapSlug(slug), [])
  const closeMap = useCallback(() => setMapSlug(null), [])

  // Signing out should never leave you stuck in an empty "favorites only" view.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!user && favoritesOnly) setFavoritesOnly(false)
  }, [user, favoritesOnly])

  const filtered = useMemo(() => {
    const base = PLANTS.filter((plant) => {
      if (effect && !plant.effects.includes(effect)) return false
      if (favoritesOnly && !favorites.has(plant.slug)) return false
      return true
    })
    const trimmed = query.trim()
    // Fuzzy, typo-tolerant, relevance-ranked search (e.g. "ninroot" → Nirnroot).
    return trimmed ? searchPlants(base, trimmed) : base
  }, [query, effect, favoritesOnly, favorites])

  const hasActiveFilters = query.trim() !== '' || effect !== '' || favoritesOnly

  function clearFilters() {
    setQuery('')
    setEffect('')
    setFavoritesOnly(false)
  }

  function handleFavoritesFilter() {
    if (!user) {
      openAuth('signin', 'Sign in to filter your grimoire favorites.')
      return
    }
    setFavoritesOnly((v) => !v)
  }

  return (
    <section id="codex" className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
      {/* Controls */}
      <div className="rounded-2xl border border-white/8 bg-[#0c0a12]/80 p-3 shadow-[0_20px_60px_-30px_rgba(0,0,0,0.9)] backdrop-blur sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <label className="relative flex-1">
            <span className="sr-only">Search ingredients, counterparts or effects</span>
            <svg
              viewBox="0 0 24 24"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment/35"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="6.5" />
              <path d="M16 16l4.5 4.5" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search 72 specimens — name, effect, or a close guess…"
              className="w-full rounded-xl border border-white/10 bg-black/35 py-2.5 pl-10 pr-4 text-sm text-parchment placeholder:text-parchment/30 transition focus:border-gold/60 focus:outline-none focus:ring-2 focus:ring-gold/20"
            />
          </label>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="relative sm:w-56">
              <span className="sr-only">Filter by alchemy effect</span>
              <select
                value={effect}
                onChange={(e) => setEffect(e.target.value)}
                className={`w-full appearance-none rounded-xl border bg-black/35 py-2.5 pl-3.5 pr-9 text-sm transition focus:border-gold/60 focus:outline-none focus:ring-2 focus:ring-gold/20 ${
                  effect ? 'border-gold/45 text-gold-light' : 'border-white/10 text-parchment/75'
                }`}
              >
                <option value="" className="bg-[#120f1a] text-parchment">
                  All effects
                </option>
                {EFFECTS.map((e) => (
                  <option key={e.name} value={e.name} className="bg-[#120f1a] text-parchment">
                    {e.name} ({e.count})
                  </option>
                ))}
              </select>
              <svg
                viewBox="0 0 24 24"
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-parchment/40"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </label>

            <button
              type="button"
              onClick={handleFavoritesFilter}
              aria-pressed={favoritesOnly}
              className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 ${
                favoritesOnly
                  ? 'border-rose-300/40 bg-rose-500/15 text-rose-100'
                  : 'border-white/10 bg-black/25 text-parchment/70 hover:border-rose-300/30 hover:text-parchment'
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill={favoritesOnly ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                <path
                  d="M12 20.5s-7.5-4.6-9.3-8.6C1.2 8.3 3.3 4.9 6.8 4.9c2 0 3.8 1.1 5.2 3 1.4-1.9 3.2-3 5.2-3 3.5 0 5.6 3.4 4.1 7-1.8 4-9.3 8.6-9.3 8.6z"
                  strokeLinejoin="round"
                />
              </svg>
              {favoritesOnly ? 'Showing favorites' : user ? `My grimoire (${favorites.size})` : 'My grimoire'}
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-parchment/45">
          <p aria-live="polite">
            Showing <span className="font-semibold text-gold-light">{filtered.length}</span> of {PLANTS.length}{' '}
            specimens
            {query.trim() && <span> · search: “{query.trim()}”</span>}
            {favoritesOnly && <span> · favorites only</span>}
            {effect && <span> · effect: {effect}</span>}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-full border border-white/10 px-3 py-1 text-[11px] font-medium text-parchment/60 transition hover:border-gold/40 hover:text-gold-light focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Cards */}
      {favoritesOnly && favoritesLoading ? (
        <div className="mt-16 flex flex-col items-center justify-center gap-3 text-center" role="status">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-gold/20 border-t-gold" aria-hidden="true" />
          <p className="text-sm text-parchment/50">Opening your grimoire…</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="mx-auto mt-14 max-w-md rounded-2xl border border-white/8 bg-[#0c0a12]/70 px-6 py-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-gold/25 bg-gold/10">
            <svg viewBox="0 0 24 24" className="h-6 w-6 text-gold-light" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M12 3c2.2 2.4 3.6 4.8 3.6 7.4 0 2.5-1.5 4.4-3.6 6.1-2.1-1.7-3.6-3.6-3.6-6.1C8.4 7.8 9.8 5.4 12 3z" strokeLinejoin="round" />
              <path d="M12 16.5V21" strokeLinecap="round" />
            </svg>
          </div>
          <h2 className="mt-4 font-display text-xl text-parchment">
            {favoritesOnly && favorites.size === 0 ? 'Your grimoire is empty' : 'No specimens found'}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-parchment/55">
            {favoritesOnly && favorites.size === 0
              ? 'Tap the heart on any card you love and it will be kept here for your next visit.'
              : 'Try a shorter word, a different spelling, a broader effect, or clear the filters to see all 72 plants again.'}
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-5 rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-sm font-medium text-gold-light transition hover:bg-gold/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light"
          >
            {favoritesOnly ? 'Browse all specimens' : 'Clear filters'}
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((plant, index) => (
            <PlantCard
              key={plant.slug}
              plant={plant}
              index={index}
              onShowPotions={openPotions}
              onShowMap={openMap}
            />
          ))}
        </div>
      )}

      {potionView && (
        <PotionDialog slug={potionView.slug} side={potionView.side} onClose={closePotions} />
      )}

      {mapSlug && <MapDialog slug={mapSlug} onClose={closeMap} />}
    </section>
  )
}
