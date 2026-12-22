'use client'

import { memo, useCallback, useEffect, useState } from 'react'
import Image from 'next/image'
import { effectTone, type Plant } from '@/lib/plants'
import { useAuth } from '@/components/auth-context'
import { readCachedFlips, writeCachedFlip } from '@/lib/card-cache'

export type PotionsSide = 'oblivion' | 'real'

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[18px] w-[18px]"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path
        d="M12 20.5s-7.5-4.6-9.3-8.6C1.2 8.3 3.3 4.9 6.8 4.9c2 0 3.8 1.1 5.2 3 1.4-1.9 3.2-3 5.2-3 3.5 0 5.6 3.4 4.1 7-1.8 4-9.3 8.6-9.3 8.6z"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function MapIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[18px] w-[18px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 4 3.5 6.2v13.3L9 17.3l6 2.4 5.5-2.2V4.2L15 6.4 9 4Z" />
      <path d="M9 4v13.3M15 6.4v13.3" strokeLinecap="round" />
      <path d="M12 8.2c1.3 0 2.3 1 2.3 2.2 0 1.7-2.3 3.6-2.3 3.6s-2.3-1.9-2.3-3.6c0-1.2 1-2.2 2.3-2.2Z" fill="currentColor" stroke="none" />
    </svg>
  )
}

export const PlantCard = memo(function PlantCard({
  plant,
  index = 0,
  onShowPotions,
  onShowMap,
}: {
  plant: Plant
  index?: number
  onShowPotions: (slug: string, side: PotionsSide) => void
  onShowMap: (slug: string) => void
}) {
  const [flipped, setFlipped] = useState(false)
  // The real-world photo is only mounted/loaded once the visitor shows intent to flip
  // (hover, focus, touch) or the card is flipped — this keeps ~750 KB of below-the-fold
  // hidden card photos out of the initial page load.
  const [photoReady, setPhotoReady] = useState(false)
  const { favorites, toggleFavorite, user } = useAuth()
  const isFavorite = favorites.has(plant.slug)

  // Restore cached flip state for cards the visitor already opened.
  useEffect(() => {
    if (readCachedFlips().has(plant.slug)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFlipped(true)
      setPhotoReady(true)
    }
  }, [plant.slug])

  const warmPhoto = useCallback(() => {
    setPhotoReady(true)
  }, [])

  const toggleFlip = useCallback(() => {
    setPhotoReady(true)
    setFlipped((v) => {
      const next = !v
      writeCachedFlip(plant.slug, next)
      return next
    })
  }, [plant.slug])

  return (
    <div
      className="flip-scene card-enter relative aspect-[3/4.35] w-full"
      style={{ animationDelay: `${Math.min(index, 12) * 35}ms` }}
      onPointerEnter={warmPhoto}
      onFocus={warmPhoto}
      onTouchStart={warmPhoto}
    >
      <div className={`flip-inner rounded-[22px] ${flipped ? 'is-flipped' : ''}`}>
        {/* ───────────── FRONT · OBLIVION ───────────── */}
        <div
          aria-hidden={flipped}
          className="flip-face border border-gold/25 bg-[#0d0a13] shadow-[0_20px_50px_-24px_rgba(0,0,0,0.95)]"
        >
          <div className="absolute inset-0 bg-[radial-gradient(120%_85%_at_50%_-10%,rgba(200,87,31,0.34),transparent_55%),radial-gradient(90%_55%_at_50%_112%,rgba(217,164,65,0.14),transparent_62%),linear-gradient(165deg,#16101f_0%,#0b0910_55%,#150d08_100%)]" />
          <div className="absolute inset-0 opacity-[0.05] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:15px_15px]" />
          <div className="absolute inset-0 ring-1 ring-inset ring-white/5" />
          {/* corner ornaments */}
          <span className="absolute left-3 top-3 h-4 w-4 rounded-tl border-l border-t border-gold/45" aria-hidden="true" />
          <span className="absolute right-3 top-3 h-4 w-4 rounded-tr border-r border-t border-gold/45" aria-hidden="true" />
          <span className="absolute bottom-3 left-3 h-4 w-4 rounded-bl border-b border-l border-gold/45" aria-hidden="true" />
          <span className="absolute bottom-3 right-3 h-4 w-4 rounded-br border-b border-r border-gold/45" aria-hidden="true" />

          <div className="relative flex h-full flex-col items-center px-5 pb-12 pt-6 text-center">
            <span className="rounded-full border border-gold/25 bg-gold/10 px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.28em] text-gold-light/90">
              Oblivion
            </span>

            <div className="relative mt-5 flex h-24 w-24 items-center justify-center rounded-full border border-gold/30 bg-black/35 shadow-[0_0_55px_rgba(200,87,31,0.3)]">
              <span className="absolute inset-1.5 rounded-full border border-gold/15" aria-hidden="true" />
              <Image
                src={plant.icon}
                alt={`${plant.name} in-game ingredient icon from Oblivion`}
                width={48}
                height={48}
                priority={index < 4}
                className="relative h-12 w-12 object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]"
              />
            </div>

            <h2 className="mt-5 font-display text-xl font-semibold leading-tight tracking-wide text-parchment">
              {plant.name}
            </h2>
            <p className="mt-1 text-[10px] uppercase tracking-[0.22em] text-parchment/40">
              Flora · Alchemy ingredient
            </p>

            <ul className="mt-4 flex max-w-full flex-wrap justify-center gap-1.5" aria-label="Alchemy effects">
              {plant.effects.map((effect) => (
                <li
                  key={effect}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium leading-none ${effectTone(effect)}`}
                >
                  {effect}
                </li>
              ))}
            </ul>

            <div className="mt-auto w-full">
              <div className="flex items-center justify-center gap-5 text-[11px] text-parchment/45">
                <span>
                  WT <span className="text-parchment/80">{plant.weight}</span>
                </span>
                <span className="h-3 w-px bg-white/10" aria-hidden="true" />
                <span>
                  VAL <span className="text-parchment/80">{plant.value}</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ───────────── BACK · REAL WORLD ───────────── */}
        <div
          aria-hidden={!flipped}
          className="flip-face flip-back border border-moss/35 bg-[#08100c] shadow-[0_20px_50px_-24px_rgba(0,0,0,0.95)]"
        >
          <div className="absolute inset-0 bg-[linear-gradient(170deg,#0e1712_0%,#070d0a_55%,#0b0d0f_100%)]" />
          <div className="absolute inset-0 ring-1 ring-inset ring-white/5" />
          <span className="absolute left-3 top-3 z-10 h-4 w-4 rounded-tl border-l border-t border-moss/50" aria-hidden="true" />
          <span className="absolute bottom-3 left-3 h-4 w-4 rounded-bl border-b border-l border-moss/50" aria-hidden="true" />

          <div className="relative flex h-full flex-col">
            <div className="relative h-[45%] w-full shrink-0 overflow-hidden">
              {photoReady ? (
                <Image
                  src={plant.real.image}
                  alt={`${plant.real.commonName} (${plant.real.scientificName}) in the real world`}
                  fill
                  loading="eager"
                  sizes="(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 23vw"
                  className="object-cover"
                />
              ) : (
                <div
                  className="h-full w-full bg-[radial-gradient(90%_80%_at_50%_20%,rgba(120,160,130,0.22),rgba(8,16,12,0.9))]"
                  aria-hidden="true"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#08100c] via-transparent to-black/25" />
              <span className="absolute left-3 top-3 rounded-full border border-moss/40 bg-black/55 px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.26em] text-moss-light backdrop-blur">
                Real world
              </span>
            </div>

            <div className="flex min-h-0 flex-1 flex-col px-4 pb-4 pt-2.5">
              <h2 className="font-display text-lg font-semibold leading-tight text-parchment">
                {plant.real.commonName}
              </h2>
              <p className="text-[12px] italic text-moss-light/90">{plant.real.scientificName}</p>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {plant.real.matchTypes.includes('looks') && (
                  <span className="rounded-full border border-gold/25 bg-gold/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-gold-light/90">
                    Looks alike
                  </span>
                )}
                {plant.real.matchTypes.includes('qualities') && (
                  <span className="rounded-full border border-moss/30 bg-moss/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-moss-light">
                    Qualities alike
                  </span>
                )}
              </div>

              <p className="mt-2 line-clamp-3 text-[12px] leading-[1.35rem] text-parchment/70 sm:line-clamp-2">
                {plant.real.looksMatch}
              </p>
              {plant.real.matchTypes.includes('qualities') && (
                <p className="mt-1.5 line-clamp-2 text-[12px] leading-[1.35rem] text-parchment/70">
                  {plant.real.qualitiesMatch}
                </p>
              )}

              <div className="mt-auto border-t border-white/5 pb-8 pt-2">
                <p className="line-clamp-1 text-[9px] text-parchment/35" title={plant.real.credit}>
                  {plant.real.credit}
                </p>
                <p className="mt-1 flex items-center gap-1 text-[10px] text-gold-light/65">
                  <svg viewBox="0 0 24 24" className="h-3 w-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="M9 15l6-6M8 7h.01M16 17h.01" strokeLinecap="round" />
                    <circle cx="12" cy="12" r="9" />
                  </svg>
                  <span className="truncate">Oblivion: {plant.name}</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Flip control — a real, invisible overlay button covering the card. Kept as a sibling of
          the card faces (and layered below the favorite/Wikipedia controls) so semantics stay clean
          and nothing is nested. */}
      <button
        type="button"
        onClick={toggleFlip}
        aria-pressed={flipped}
        aria-label={
          flipped
            ? `Flip ${plant.name} back to the Oblivion side`
            : `Flip ${plant.name} to reveal its real-world counterpart, ${plant.real.commonName}`
        }
        className="absolute inset-0 z-20 cursor-pointer rounded-[22px] outline-none focus-visible:ring-2 focus-visible:ring-gold-light focus-visible:ring-offset-2 focus-visible:ring-offset-[#08070c]"
      />

      {/* Favorite toggle — sibling of the flip target so it is never a nested interactive element */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          toggleFavorite(plant.slug)
        }}
        aria-pressed={isFavorite}
        aria-label={
          isFavorite
            ? `Remove ${plant.name} from your favorites`
            : user
              ? `Save ${plant.name} to your favorites`
              : `Sign in to save ${plant.name} to your favorites`
        }
        title={isFavorite ? 'Remove from favorites' : 'Save to favorites'}
        className={`absolute right-3 top-3 z-30 flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur transition focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light ${
          isFavorite
            ? 'border-rose-300/50 bg-rose-500/25 text-rose-200 shadow-[0_0_18px_rgba(244,63,94,0.35)]'
            : 'border-white/15 bg-black/50 text-parchment/70 hover:border-gold/50 hover:text-gold-light'
        }`}
      >
        <HeartIcon filled={isFavorite} />
      </button>

      {/* Map emblem — top-left, across from the favorite heart. Opens where-to-find map (Oblivion side only) */}
      <button
        type="button"
        tabIndex={flipped ? -1 : 0}
        aria-hidden={flipped}
        aria-haspopup="dialog"
        onClick={(e) => {
          e.stopPropagation()
          onShowMap(plant.slug)
        }}
        aria-label={`Map — show where ${plant.name} can be found in Cyrodiil`}
        title={`Where to find ${plant.name} in Cyrodiil`}
        className={`absolute left-3 top-3 z-30 flex h-9 w-9 items-center justify-center rounded-full border border-gold/35 bg-black/55 text-gold-light backdrop-blur transition hover:border-gold/70 hover:bg-gold/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light ${
          flipped ? 'pointer-events-none opacity-0' : 'opacity-100'
        }`}
      >
        <MapIcon />
      </button>

      {/* Potions trigger (front / Oblivion side) — active only while the front face is showing */}
      <button
        type="button"
        tabIndex={flipped ? -1 : 0}
        aria-hidden={flipped}
        aria-haspopup="dialog"
        onClick={(e) => {
          e.stopPropagation()
          onShowPotions(plant.slug, 'oblivion')
        }}
        aria-label={`Potions? — show Oblivion potions and combinations for ${plant.name}`}
        className={`absolute bottom-3 left-3 z-30 inline-flex items-center gap-1 rounded-full border border-gold/35 bg-black/70 px-2.5 py-1 text-[10px] font-semibold text-gold-light backdrop-blur transition hover:border-gold/70 hover:bg-gold/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 ${
          flipped ? 'pointer-events-none opacity-0' : 'opacity-100'
        }`}
      >
        <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M9 3h6M10 3v6.2L5.2 17a2.4 2.4 0 002 3.6h9.6a2.4 2.4 0 002-3.6L14 9.2V3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M7.5 15.5c1.6-1.1 3.2-1.1 4.8 0s3.2 1.1 4.8 0" strokeLinecap="round" />
        </svg>
        Potions?
      </button>

      {/* Front-side flip hint — sits in the bottom row next to Potions? on the Oblivion face */}
      <span
        aria-hidden={flipped}
        className={`pointer-events-none absolute bottom-3 right-5 z-30 flex h-[25px] items-center gap-1 whitespace-nowrap text-[10px] font-medium leading-none text-gold-light/80 transition ${
          flipped ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <svg viewBox="0 0 24 24" className="h-3 w-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M20 12a8 8 0 10-2.3 5.7M20 7v5h-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Tap to cross into the real world
      </span>

      {/* Potions trigger (back / real-world side) — opposite the Wikipedia link; active only when flipped */}
      <button
        type="button"
        tabIndex={flipped ? 0 : -1}
        aria-hidden={!flipped}
        aria-haspopup="dialog"
        onClick={(e) => {
          e.stopPropagation()
          onShowPotions(plant.slug, 'real')
        }}
        aria-label={`Potions? — show real-world uses and preparations for ${plant.real.commonName}`}
        className={`absolute bottom-3 left-3 z-30 inline-flex items-center gap-1 rounded-full border border-moss/45 bg-black/70 px-2.5 py-1 text-[10px] font-semibold text-moss-light backdrop-blur transition hover:border-moss/80 hover:bg-moss/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-moss/60 ${
          flipped ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M9 3h6M10 3v6.2L5.2 17a2.4 2.4 0 002 3.6h9.6a2.4 2.4 0 002-3.6L14 9.2V3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M7.5 15.5c1.6-1.1 3.2-1.1 4.8 0s3.2 1.1 4.8 0" strokeLinecap="round" />
        </svg>
        Potions?
      </button>

      {/* Wikipedia link — active only when the back face is showing */}
      <a
        href={plant.real.wikipediaUrl}
        target="_blank"
        rel="noopener noreferrer"
        tabIndex={flipped ? 0 : -1}
        aria-hidden={!flipped}
        onClick={(e) => e.stopPropagation()}
        className={`absolute bottom-3 right-3 z-30 rounded-full border border-gold/30 bg-black/65 px-2.5 py-1 text-[10px] font-medium text-gold-light backdrop-blur transition hover:border-gold/60 hover:text-gold-light/100 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 ${
          flipped ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        Wikipedia ↗
      </a>
    </div>
  )
})
