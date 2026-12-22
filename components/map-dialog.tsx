'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import {
  getLocations,
  LOCATION_KIND_LABEL,
  LOCATION_KIND_ORDER,
  MAP_HEIGHT,
  MAP_IMAGE,
  MAP_REGIONS,
  MAP_WIDTH,
  type LocationKind,
} from '@/lib/locations'

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
    </svg>
  )
}

function KindGlyph({ kind, className = 'h-3 w-3' }: { kind: LocationKind; className?: string }) {
  const tone =
    kind === 'dungeon'
      ? 'text-[#e58b52]'
      : kind === 'planar'
        ? 'text-violet-300'
        : kind === 'vendor'
          ? 'text-sky-300'
          : kind === 'container'
            ? 'text-parchment/55'
            : kind === 'region'
              ? 'text-amber-300'
              : 'text-gold-light'

  return (
    <svg viewBox="0 0 12 12" className={`${className} shrink-0 ${tone}`} fill="currentColor" aria-hidden="true">
      {kind === 'settlement' && <circle cx="6" cy="6" r="4" />}
      {kind === 'landmark' && <path d="M6 1l5 5-5 5-5-5z" />}
      {kind === 'dungeon' && <path d="M6 1.4L11.2 10H0.8z" />}
      {kind === 'planar' && <path d="M6 1a5 5 0 10 4.6 7 4.2 4.2 0 01-4.6-7z" />}
      {kind === 'vendor' && <path d="M2.2 4.4h7.6l-.9 6.2H3.1z" />}
      {kind === 'container' && (
        <path d="M1.6 4.2h8.8v6H1.6zM1.6 4.2l1.3-2h6.2l1.3 2" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      )}
      {kind === 'region' && (
        <path d="M1.4 3.1l3-1.1 3.2 1.1 3-1.1v7l-3 1.1-3.2-1.1-3 1.1z" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      )}
    </svg>
  )
}

function PinShape({ kind, active }: { kind: LocationKind; active: boolean }) {
  const common = {
    stroke: '#24170b',
    strokeWidth: 1.2,
    strokeLinejoin: 'round' as const,
    className: `pin-shape ${active ? 'is-active' : ''}`,
  }
  if (kind === 'settlement') {
    return <circle r={4.6} fill="#fff1cf" {...common} />
  }
  if (kind === 'dungeon') {
    return <path d="M 0 -6.4 L 6.2 5.2 L -6.2 5.2 Z" fill="#e06b2d" {...common} />
  }
  return <path d="M 0 -6.8 L 6.8 0 L 0 6.8 L -6.8 0 Z" fill="#f0cf87" {...common} />
}

interface MapPin {
  locIndex: number
  name: string
  kind: LocationKind
  x: number
  y: number
}

const LEGEND_LABEL: Partial<Record<LocationKind, string>> = {
  settlement: 'Settlement',
  landmark: 'Landmark',
  dungeon: 'Dungeon',
  vendor: 'Vendor',
  container: 'Container',
  planar: 'Oblivion plane',
  region: 'Region',
}

function toMapPoint(point: number[]): [number, number] | null {
  const [x, y] = point
  if (typeof x !== 'number' || typeof y !== 'number') return null
  return [(x / 100) * MAP_WIDTH, (y / 100) * MAP_HEIGHT]
}

function kindCaption(kind: LocationKind): string {
  if (kind === 'settlement') return 'Settlement'
  if (kind === 'dungeon') return 'Dungeon'
  if (kind === 'landmark') return 'Landmark'
  if (kind === 'planar') return 'Plane of Oblivion'
  if (kind === 'vendor') return 'Vendor'
  if (kind === 'container') return 'Container / interior'
  return 'Region'
}

export function MapDialog({ slug, onClose }: { slug: string; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const restoreFocusRef = useRef<HTMLElement | null>(null)
  const [selectedLoc, setSelectedLoc] = useState<number | null>(null)

  const info = useMemo(() => getLocations(slug), [slug])

  const pins = useMemo<MapPin[]>(() => {
    if (!info) return []
    const result: MapPin[] = []
    info.locations.forEach((loc, locIndex) => {
      if (!loc.points) return
      for (const point of loc.points) {
        const xy = toMapPoint(point)
        if (!xy) continue
        result.push({ locIndex, name: loc.name, kind: loc.kind, x: xy[0], y: xy[1] })
      }
    })
    return result
  }, [info])

  const hotspots = useMemo<[number, number][]>(() => {
    if (!info?.hotspots) return []
    const result: [number, number][] = []
    for (const point of info.hotspots) {
      const xy = toMapPoint(point)
      if (xy) result.push(xy)
    }
    return result
  }, [info])

  const groups = useMemo(() => {
    if (!info) return []
    return LOCATION_KIND_ORDER.map((kind) => ({
      kind,
      items: info.locations
        .map((loc, index) => ({ loc, index }))
        .filter(({ loc }) => loc.kind === kind),
    })).filter((group) => group.items.length > 0)
  }, [info])

  const planarLocations = useMemo(
    () => (info ? info.locations.filter((loc) => loc.kind === 'planar') : []),
    [info],
  )

  // Open the native modal dialog (focus trap + Escape handling for free) and lock page scroll.
  useEffect(() => {
    restoreFocusRef.current = document.activeElement as HTMLElement | null
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
      if (dialog?.open) dialog.close()
      restoreFocusRef.current?.focus?.()
    }
  }, [])

  // Keep keyboard focus cycling inside the dialog (native modal makes the page inert,
  // and this wraps Tab/Shift+Tab between the first and last control).
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== 'Tab') return
    const dialog = dialogRef.current
    if (!dialog) return
    const focusables = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((el) => el.offsetParent !== null)
    if (focusables.length === 0) {
      event.preventDefault()
      return
    }
    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    const activeNode = document.activeElement
    if (event.shiftKey) {
      if (activeNode === first || !(activeNode instanceof Node) || !dialog.contains(activeNode)) {
        event.preventDefault()
        last.focus()
      }
    } else if (activeNode === last || !(activeNode instanceof Node) || !dialog.contains(activeNode)) {
      event.preventDefault()
      first.focus()
    }
  }

  const plant = info?.plant
  const activeLocation =
    info && selectedLoc != null && selectedLoc >= 0 && selectedLoc < info.locations.length
      ? info.locations[selectedLoc]
      : null
  const activeRegionName = activeLocation?.kind === 'region' ? activeLocation.name : null
  const hasMapFeatures = pins.length > 0 || (info?.regions.length ?? 0) > 0 || hotspots.length > 0
  const pinKinds = Array.from(new Set(pins.map((pin) => pin.kind)))
  const sourceUrl = info?.sources[0] ?? plant?.page

  const selectLocation = (index: number) => {
    setSelectedLoc((current) => (current === index ? null : index))
  }

  return (
    <dialog
      ref={dialogRef}
      className="map-dialog"
      aria-labelledby="map-dialog-title"
      aria-describedby="map-dialog-summary"
      onKeyDown={handleKeyDown}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose()
      }}
    >
      {info && plant ? (
        <div className="flex max-h-[min(92dvh,940px)] flex-col max-sm:max-h-[calc(100dvh-1rem)]">
          {/* Header */}
          <div className="relative shrink-0 border-b border-gold/15 bg-[radial-gradient(80%_140%_at_20%_0%,rgba(217,164,65,0.14),transparent_60%)] px-5 pb-4 pt-5 sm:px-7">
            <button
              type="button"
              autoFocus
              onClick={onClose}
              aria-label="Close map dialog"
              className="absolute right-3.5 top-3.5 z-10 flex h-9 w-9 items-center justify-center rounded-full text-parchment/55 transition hover:bg-white/5 hover:text-parchment focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
            >
              <CloseIcon />
            </button>

            <div className="flex items-start gap-3.5 pr-10">
              <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-gold/30 bg-black/40 shadow-[0_0_35px_rgba(200,87,31,0.25)]">
                {/* Direct static icon (no image-optimizer round trip) so the dialog opens instantly */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={plant.icon} alt="" width={32} height={32} decoding="async" className="h-8 w-8 object-contain" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-gold/75">
                  Alchemy · Where to find
                </p>
                <h2 id="map-dialog-title" className="mt-1 font-display text-2xl leading-tight text-parchment sm:text-3xl">
                  {plant.name}
                </h2>
                <p className="mt-0.5 text-sm text-parchment/55">
                  Cyrodiil, 3E 433 · Harvesting map
                </p>
              </div>
            </div>

            <p id="map-dialog-summary" className="mt-3 text-[13px] leading-relaxed text-parchment/75">
              {info.summary}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-1.5" aria-label="At a glance">
              <span
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                  info.harvestable
                    ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-100'
                    : 'border-amber-400/25 bg-amber-400/10 text-amber-100'
                }`}
              >
                {info.harvestable ? 'Harvestable in the wild' : 'Not harvestable — samples / vendors'}
              </span>
              {info.regions.map((region) => (
                <span
                  key={region}
                  className="rounded-full border border-gold/25 bg-gold/10 px-2.5 py-1 text-[11px] text-gold-light"
                >
                  {region}
                </span>
              ))}
              {planarLocations.length > 0 && (
                <span className="rounded-full border border-violet-400/35 bg-violet-400/10 px-2.5 py-1 text-[11px] text-violet-100">
                  Planes of Oblivion
                </span>
              )}
              {sourceUrl && (
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-parchment/70 transition hover:border-gold/40 hover:text-gold-light focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
                >
                  UESP wiki ↗
                </a>
              )}
            </div>
          </div>

          {/* Body */}
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 sm:p-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:overflow-hidden">
            {/* Map */}
            <div className="min-w-0">
              <div className="relative aspect-[900/735] w-full overflow-hidden rounded-xl border border-gold/25 bg-[#b9a37c] shadow-[0_18px_50px_-28px_rgba(0,0,0,0.9)]">
                <Image
                  src={MAP_IMAGE}
                  alt={`Map of Cyrodiil showing where ${plant.name} can be found`}
                  fill
                  unoptimized
                  sizes="(min-width: 1024px) 620px, 94vw"
                  className="object-cover"
                />
                <svg
                  viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
                  className="absolute inset-0 h-full w-full"
                  aria-hidden="true"
                >
                  {/* Highlighted regions */}
                  {info.regions.map((regionName) => {
                    const region = MAP_REGIONS[regionName]
                    if (!region) return null
                    const isActive = activeRegionName === regionName
                    return (
                      <path
                        key={`region-${regionName}`}
                        d={region.polygon}
                        fill="#c8571f"
                        fillOpacity={isActive ? 0.3 : 0.17}
                        stroke="#9a3f12"
                        strokeOpacity={isActive ? 0.95 : 0.65}
                        strokeWidth={isActive ? 2.2 : 1.5}
                        strokeDasharray={isActive ? undefined : '5 3'}
                        strokeLinejoin="round"
                        className="map-region-highlight pointer-events-none"
                      />
                    )
                  })}

                  {/* High-concentration cells from the wiki */}
                  {hotspots.map(([x, y], index) => (
                    <circle
                      key={`hotspot-${index}`}
                      cx={x}
                      cy={y}
                      r={3.4}
                      fill="#f0cf87"
                      fillOpacity={0.75}
                      stroke="#7c4a12"
                      strokeWidth={0.7}
                      className="map-hotspot pointer-events-none"
                    />
                  ))}

                  {/* Region name pills */}
                  {info.regions.map((regionName) => {
                    const region = MAP_REGIONS[regionName]
                    if (!region) return null
                    const [lx, ly] = region.label
                    const width = regionName.length * 6.1 + 20
                    const isActive = activeRegionName === regionName
                    return (
                      <g key={`region-label-${regionName}`} className="pointer-events-none">
                        <rect
                          x={lx - width / 2}
                          y={ly - 11}
                          width={width}
                          height={22}
                          rx={11}
                          fill="#0d0a13"
                          fillOpacity={isActive ? 0.95 : 0.82}
                          stroke={isActive ? '#fff1cf' : '#d9a441'}
                          strokeOpacity={isActive ? 0.95 : 0.6}
                          strokeWidth={isActive ? 1.4 : 1}
                        />
                        <text
                          x={lx}
                          y={ly + 4}
                          textAnchor="middle"
                          fontSize={11}
                          fill={isActive ? '#fff3d1' : '#f0cf87'}
                          style={{ fontFamily: 'var(--font-cinzel), serif', letterSpacing: '0.04em' }}
                        >
                          {regionName}
                        </text>
                      </g>
                    )
                  })}

                  {/* Location pins */}
                  {pins.map((pin, index) => {
                    const isActive = selectedLoc === pin.locIndex
                    return (
                      <g
                        key={`${pin.locIndex}-${index}`}
                        transform={`translate(${pin.x.toFixed(1)} ${pin.y.toFixed(1)})`}
                        className="map-pin cursor-pointer"
                        onClick={() => selectLocation(pin.locIndex)}
                      >
                        <title>{pin.name}</title>
                        {isActive && (
                          <circle r={11.5} fill="none" stroke="#fff3d1" strokeWidth={2} className="map-pin-pulse" />
                        )}
                        <PinShape kind={pin.kind} active={isActive} />
                      </g>
                    )
                  })}
                </svg>

                {/* Legend */}
                {(pinKinds.length > 0 || hotspots.length > 0) && (
                  <div className="pointer-events-none absolute left-2 top-2 z-10 flex max-w-[46%] flex-wrap gap-1.5 rounded-lg border border-gold/20 bg-[#0d0a13]/78 px-2 py-1.5 text-[9px] font-medium text-parchment/80 backdrop-blur-sm sm:left-3 sm:top-3 sm:text-[10px]">
                    {pinKinds.map((kind) => (
                      <span key={kind} className="inline-flex items-center gap-1">
                        <KindGlyph kind={kind} className="h-2.5 w-2.5" />
                        {LEGEND_LABEL[kind] ?? kind}
                      </span>
                    ))}
                    {hotspots.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <span className="inline-block h-2 w-2 rounded-full bg-gold-light/80 ring-1 ring-[#7c4a12]" aria-hidden="true" />
                        High concentration
                      </span>
                    )}
                  </div>
                )}

                {/* Planes of Oblivion inset */}
                {planarLocations.length > 0 && (
                  <div className="absolute right-2 top-2 z-10 w-[44%] max-w-[178px] rounded-lg border border-violet-400/40 bg-[#120b1e]/90 p-2.5 text-[10px] text-violet-100 shadow-lg backdrop-blur-sm sm:right-3 sm:top-3 sm:text-[11px]">
                    <p className="flex items-center gap-1.5 font-semibold uppercase tracking-[0.14em] text-violet-200">
                      <KindGlyph kind="planar" className="h-3 w-3" />
                      Planes of Oblivion
                    </p>
                    <p className="mt-1 leading-snug text-violet-100/75">
                      {planarLocations.length} planar location{planarLocations.length === 1 ? '' : 's'} — see the list for
                      where it grows beyond Tamriel.
                    </p>
                  </div>
                )}

                {/* Empty-map callout */}
                {!hasMapFeatures && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#0d0a13]/45 p-4">
                    <div className="max-w-[260px] rounded-xl border border-gold/30 bg-[#0d0a13]/92 px-4 py-3 text-center shadow-lg">
                      <p className="font-display text-sm text-gold-light">
                        {info.harvestable ? 'No wild map pins' : 'Not found in the wild'}
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-parchment/70">
                        {info.harvestable
                          ? 'Check the locations list for details on where to find it.'
                          : 'See the locations list for vendors, containers and guaranteed samples.'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Selected location callout */}
                {activeLocation && (
                  <div className="absolute inset-x-2 bottom-2 z-20 max-h-[46%] overflow-y-auto rounded-lg border border-gold/35 bg-[#0d0a13]/94 p-2.5 text-[11px] text-parchment shadow-lg backdrop-blur-sm sm:inset-x-auto sm:bottom-3 sm:left-3 sm:max-w-[64%] sm:p-3">
                    <div className="flex items-start justify-between gap-3">
                      <p className="flex items-center gap-1.5 font-semibold text-gold-light">
                        <KindGlyph kind={activeLocation.kind} />
                        {activeLocation.name}
                        <span className="text-[9px] font-medium uppercase tracking-[0.14em] text-parchment/40">
                          {kindCaption(activeLocation.kind)}
                        </span>
                      </p>
                      <button
                        type="button"
                        onClick={() => setSelectedLoc(null)}
                        aria-label="Clear selected location"
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-parchment/50 transition hover:bg-white/10 hover:text-parchment focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
                      >
                        <CloseIcon />
                      </button>
                    </div>
                    <p className="mt-1 leading-relaxed text-parchment/75">{activeLocation.notes}</p>
                    {activeLocation.points && activeLocation.points.length > 1 && (
                      <p className="mt-1 text-[10px] text-parchment/45">
                        {activeLocation.points.length} marked spots on the map
                      </p>
                    )}
                  </div>
                )}
              </div>

              <p className="mt-2 px-1 text-[10px] leading-relaxed text-parchment/35">
                Locations researched from the UESP Oblivion wiki. Map art: UESP original Cyrodiil map (Bethesda
                Softworks). Region outlines are approximate.
              </p>
            </div>

            {/* Locations list */}
            <aside className="min-h-0 lg:overflow-y-auto lg:pr-1" aria-label={`Where to find ${plant.name}`}>
              <div className="space-y-4">
                {groups.map((group) => (
                  <section key={group.kind} aria-label={LOCATION_KIND_LABEL[group.kind]}>
                    <h3 className="flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-gold/75">
                      <KindGlyph kind={group.kind} className="h-3 w-3" />
                      {LOCATION_KIND_LABEL[group.kind]}
                      <span className="font-normal tracking-normal text-parchment/35">({group.items.length})</span>
                    </h3>
                    <ul className="mt-1.5 space-y-1.5">
                      {group.items.map(({ loc, index }) => {
                        const isSelected = selectedLoc === index
                        return (
                          <li key={`${group.kind}-${loc.name}-${index}`}>
                            <button
                              type="button"
                              onClick={() => selectLocation(index)}
                              aria-pressed={isSelected}
                              className={`flex w-full items-start gap-2 rounded-lg border px-2.5 py-2 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 ${
                                isSelected
                                  ? 'border-gold/50 bg-gold/10'
                                  : 'border-white/8 bg-white/[0.02] hover:border-gold/30 hover:bg-white/[0.045]'
                              }`}
                            >
                              <span className="mt-0.5">
                                <KindGlyph kind={loc.kind} />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                  <span className="text-[12.5px] font-medium leading-snug text-parchment">
                                    {loc.name}
                                  </span>
                                  {loc.points && loc.points.length > 0 && (
                                    <span className="rounded-full border border-gold/25 bg-gold/10 px-1.5 py-px text-[9px] font-medium text-gold-light/90">
                                      {loc.points.length} pin{loc.points.length === 1 ? '' : 's'}
                                    </span>
                                  )}
                                </span>
                                <span className="mt-1 block text-[11px] leading-[1.45] text-parchment/60">
                                  {loc.notes}
                                </span>
                              </span>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                ))}

                {groups.length === 0 && (
                  <p className="rounded-lg border border-white/8 bg-white/[0.02] px-3 py-4 text-xs text-parchment/55">
                    No location notes are available for this ingredient yet.
                  </p>
                )}
              </div>
            </aside>
          </div>
        </div>
      ) : (
        <div className="p-6 text-sm text-parchment/80">
          <p>Map information is unavailable for this ingredient.</p>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="mt-4 rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-xs font-semibold text-gold-light"
          >
            Close
          </button>
        </div>
      )}
    </dialog>
  )
}
