'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { effectTone } from '@/lib/plants'
import { getPotionInfo, POTION_NOTES, POTION_SOURCE } from '@/lib/potions'
import {
  getRealUses,
  REAL_USES_DISCLAIMER,
  categoryTone,
} from '@/lib/real-uses'
import type { PotionsSide } from '@/components/plant-card'

function FlaskIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M9 3h6M10 3v6.2L5.2 17a2.4 2.4 0 002 3.6h9.6a2.4 2.4 0 002-3.6L14 9.2V3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7.5 15.5c1.6-1.1 3.2-1.1 4.8 0s3.2 1.1 4.8 0" strokeLinecap="round" />
    </svg>
  )
}

function sourceLabel(url: string): string {
  try {
    const parsed = new URL(url)
    const path = decodeURIComponent(parsed.pathname).replace(/^\/wiki\//, '').replace(/_/g, ' ')
    return path && path !== '/' ? `${parsed.hostname.replace(/^www\./, '')} · ${path}` : parsed.hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

export function PotionDialog({
  slug,
  side,
  onClose,
}: {
  slug: string
  side: PotionsSide
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const restoreFocusRef = useRef<HTMLElement | null>(null)
  const [stack, setStack] = useState<string[]>([slug])

  const currentSlug = side === 'oblivion' ? stack[stack.length - 1] : slug
  const info = useMemo(() => getPotionInfo(currentSlug), [currentSlug])
  const real = useMemo(() => getRealUses(slug), [slug])
  const plant = info?.plant ?? real?.plant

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

  // Jump back to the top when the visitor explores a partner ingredient.
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 })
  }, [currentSlug])

  // Keep keyboard focus cycling inside the dialog (native modal makes the page inert,
  // and this wraps Tab/Shift+Tab between the first and last control).
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== 'Tab') return
    const dialog = dialogRef.current
    if (!dialog) return
    const focusables = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((el) => el.offsetParent !== null && !el.closest('details:not([open])'))
    if (focusables.length === 0) {
      event.preventDefault()
      return
    }
    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    const active = document.activeElement
    if (event.shiftKey) {
      if (active === first || !(active instanceof Node) || !dialog.contains(active)) {
        event.preventDefault()
        last.focus()
      }
    } else if (active === last || !(active instanceof Node) || !dialog.contains(active)) {
      event.preventDefault()
      first.focus()
    }
  }

  const goToPartner = (partnerSlug: string) => {
    setStack((prev) => [...prev, partnerSlug])
  }

  const goBack = () => {
    setStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))
  }

  const hasContent = side === 'oblivion' ? Boolean(info) : Boolean(real)
  const realCategories = real ? Array.from(new Set(real.uses.map((use) => use.category))) : []

  return (
    <dialog
      ref={dialogRef}
      className="potion-dialog"
      data-side={side}
      aria-labelledby="potion-dialog-title"
      aria-describedby="potion-dialog-summary"
      onKeyDown={handleKeyDown}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose()
      }}
    >
      {hasContent && plant ? (
        <div className="flex max-h-[min(88dvh,900px)] flex-col max-sm:max-h-[calc(100dvh-1rem)]">
          {/* Header */}
          <div
            className={`relative shrink-0 border-b px-5 pb-4 pt-5 sm:px-7 ${
              side === 'oblivion'
                ? 'border-gold/15 bg-[radial-gradient(80%_140%_at_20%_0%,rgba(217,164,65,0.14),transparent_60%)]'
                : 'border-moss/25 bg-[radial-gradient(80%_140%_at_20%_0%,rgba(120,170,130,0.16),transparent_60%)]'
            }`}
          >
            <button
              type="button"
              autoFocus
              onClick={onClose}
              aria-label={side === 'oblivion' ? 'Close potions dialog' : 'Close real-world uses dialog'}
              className="absolute right-3.5 top-3.5 z-10 flex h-9 w-9 items-center justify-center rounded-full text-parchment/55 transition hover:bg-white/5 hover:text-parchment focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
              </svg>
            </button>

            {side === 'oblivion' && info ? (
              <>
                <div className="flex items-start gap-3.5 pr-10">
                  <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-gold/30 bg-black/40 shadow-[0_0_35px_rgba(200,87,31,0.25)]">
                    {/* Direct static icon (no image-optimizer round trip) so the dialog opens instantly */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={plant.icon} alt="" width={32} height={32} decoding="async" className="h-8 w-8 object-contain" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-gold/75">
                      Alchemy · Potions &amp; combinations
                    </p>
                    <h2 id="potion-dialog-title" className="mt-1 font-display text-2xl leading-tight text-parchment sm:text-3xl">
                      {plant.name}
                    </h2>
                    <p className="mt-0.5 text-sm text-parchment/55">
                      In Oblivion this flora becomes{' '}
                      <span className="italic text-moss-light/90">{plant.real.commonName}</span>
                    </p>
                  </div>
                </div>

                {stack.length > 1 && (
                  <button
                    type="button"
                    onClick={goBack}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs text-parchment/70 transition hover:border-gold/40 hover:text-parchment focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
                  >
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <path d="M15 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    Back
                  </button>
                )}

                <p id="potion-dialog-summary" className="mt-3 text-[13px] leading-relaxed text-parchment/70">
                  Mix 2–4 ingredients that share an effect. Here is every potion{' '}
                  <span className="text-parchment">{plant.name}</span> can contribute to, and which other flora
                  in the codex it combines with.
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5" aria-label="At a glance">
                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-parchment/75">
                    {info.totalPotions} potion {info.totalPotions === 1 ? 'effect' : 'effects'}
                  </span>
                  {info.combineCount > 0 && (
                    <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 text-[11px] text-emerald-100">
                      {info.combineCount} mixable with other flora
                    </span>
                  )}
                  {info.uniqueCount > 0 && (
                    <span className="rounded-full border border-amber-400/25 bg-amber-400/10 px-2.5 py-1 text-[11px] text-amber-100">
                      {info.uniqueCount} unique in this codex
                    </span>
                  )}
                </div>
              </>
            ) : real ? (
              <>
                <div className="flex items-start gap-3.5 pr-10">
                  <span className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-moss/40 bg-black/40 shadow-[0_0_35px_rgba(80,140,100,0.25)]">
                    {/* Direct static immutable photo — already cached from the flipped card */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={plant.real.image}
                      alt=""
                      width={48}
                      height={48}
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-moss-light/85 sm:tracking-[0.28em]">
                      Real world · Usages &amp; preparations
                    </p>
                    <h2 id="potion-dialog-title" className="mt-1 font-display text-2xl leading-tight text-parchment sm:text-3xl">
                      {real.commonName}
                    </h2>
                    <p className="mt-0.5 text-sm italic text-moss-light/90">{real.scientificName}</p>
                    <p className="mt-1 text-xs text-parchment/55">
                      In Oblivion this is{' '}
                      <span className="not-italic text-gold-light/85">{plant.name}</span>
                    </p>
                  </div>
                </div>

                <p id="potion-dialog-summary" className="mt-3 text-[13px] leading-relaxed text-parchment/75">
                  {real.summary}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5" aria-label="At a glance">
                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-parchment/75">
                    {real.uses.length} real-world {real.uses.length === 1 ? 'use' : 'uses'}
                  </span>
                  {realCategories.length > 0 && (
                    <span className="rounded-full border border-moss/30 bg-moss/10 px-2.5 py-1 text-[11px] text-moss-light">
                      {realCategories.length} {realCategories.length === 1 ? 'category' : 'categories'}
                    </span>
                  )}
                  {real.traditionalPotions && (
                    <span className="rounded-full border border-gold/30 bg-gold/10 px-2.5 py-1 text-[11px] text-gold-light/90">
                      Traditional preparations
                    </span>
                  )}
                  {real.safety && (
                    <span className="rounded-full border border-rose-400/35 bg-rose-500/15 px-2.5 py-1 text-[11px] text-rose-100">
                      Safety note
                    </span>
                  )}
                </div>
              </>
            ) : null}
          </div>

          {/* Scrollable body */}
          <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-7">
            {side === 'oblivion' && info ? (
              <>
                {!info.hasAnyPartner && (
                  <div className="mb-4 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] px-4 py-3 text-[13px] leading-relaxed text-amber-100/90">
                    None of the 72 flora in this codex share any of {plant.name}&apos;s effects, so it cannot be
                    mixed with another flora here. At Alchemy 100 a Master can brew a single-ingredient potion
                    using only its first effect.
                  </div>
                )}

                <ul className="space-y-3">
                  {info.potions.map((potion) => (
                    <li key={potion.effect} className="rounded-xl border border-white/8 bg-black/30 p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-medium leading-none ${effectTone(potion.effect)}`}
                        >
                          {potion.effect}
                        </span>
                        <span className="text-[11px] text-parchment/60">{potion.potionName}</span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-parchment/80">{potion.description}</p>

                      {potion.partners.length > 0 ? (
                        <>
                          <p className="mt-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-parchment/60">
                            Combine with {potion.partnerCount} other flora
                          </p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {potion.partners.map((partner) => (
                              <button
                                key={partner.slug}
                                type="button"
                                onClick={() => goToPartner(partner.slug)}
                                aria-label={`View potions for ${partner.name}`}
                                title={`Shares ${potion.effect} — view ${partner.name}'s potions`}
                                className="group inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1 pr-2.5 text-xs text-parchment/80 transition hover:border-gold/50 hover:bg-gold/10 hover:text-parchment focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={partner.icon}
                                  alt=""
                                  width={20}
                                  height={20}
                                  loading="lazy"
                                  decoding="async"
                                  className="h-5 w-5 object-contain"
                                />
                                {partner.name}
                              </button>
                            ))}
                          </div>
                          {potion.examplePartner && (
                            <p className="mt-2.5 text-[11px] text-gold-light/70">
                              Quick 2-ingredient mix: {plant.name} + {potion.examplePartner.name}
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="mt-3 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2 text-xs leading-relaxed text-parchment/55">
                          No other flora in this codex shares <span className="text-parchment/75">{potion.effect}</span>,
                          so it can&apos;t be combined for this effect here.
                        </p>
                      )}
                    </li>
                  ))}
                </ul>

                <details className="mt-4 rounded-xl border border-white/8 bg-black/25 px-4 py-3 text-xs leading-relaxed text-parchment/60">
                  <summary className="cursor-pointer select-none font-medium text-parchment/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60">
                    How mixing works in Oblivion
                  </summary>
                  <p className="mt-2">{POTION_NOTES}</p>
                  <a
                    href={POTION_SOURCE}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex rounded text-gold-light/80 underline decoration-gold/30 underline-offset-2 hover:text-gold-light focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
                  >
                    Read more on UESP ↗
                  </a>
                </details>
              </>
            ) : real ? (
              <>
                {real.safety && (
                  <div className="mb-4 flex gap-3 rounded-xl border border-rose-400/30 bg-rose-500/[0.08] px-4 py-3 text-[13px] leading-relaxed text-rose-50/90">
                    <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-rose-200" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <path d="M12 9v4M12 17h.01M10.3 4.2L2.8 17.5A1.8 1.8 0 004.4 20h15.2a1.8 1.8 0 001.6-2.5L13.7 4.2a1.9 1.9 0 00-3.4 0z" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <div>
                      <p className="font-semibold text-rose-100">Safety note</p>
                      <p className="mt-0.5 text-rose-50/85">{real.safety}</p>
                    </div>
                  </div>
                )}

                {real.uses.length > 0 ? (
                  <ul className="space-y-3">
                    {real.uses.map((use, i) => (
                      <li key={`${use.name}-${i}`} className="rounded-xl border border-white/8 bg-black/30 p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full border px-2.5 py-1 text-[11px] font-medium leading-none ${categoryTone(use.category)}`}
                          >
                            {use.category}
                          </span>
                          <h3 className="font-display text-[15px] font-semibold leading-snug text-parchment">
                            {use.name}
                          </h3>
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-parchment/80">{use.description}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="rounded-xl border border-white/8 bg-black/30 px-4 py-3 text-sm text-parchment/65">
                    No documented real-world uses for this counterpart yet.
                  </p>
                )}

                {real.traditionalPotions && (
                  <div className="mt-3 rounded-xl border border-gold/20 bg-gold/[0.05] p-4">
                    <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-light/85">
                      <FlaskIcon />
                      Traditional preparations &amp; potions
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-parchment/80">{real.traditionalPotions}</p>
                  </div>
                )}

                <details className="mt-4 rounded-xl border border-white/8 bg-black/25 px-4 py-3 text-xs leading-relaxed text-parchment/60">
                  <summary className="cursor-pointer select-none font-medium text-parchment/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60">
                    About these notes &amp; sources
                  </summary>
                  <p className="mt-2">{REAL_USES_DISCLAIMER}</p>
                  {real.sources.length > 0 && (
                    <ul className="mt-2.5 space-y-1.5">
                      {real.sources.map((source) => (
                        <li key={source}>
                          <a
                            href={source}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex break-all rounded text-gold-light/80 underline decoration-gold/30 underline-offset-2 hover:text-gold-light focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
                          >
                            {sourceLabel(source)} ↗
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </details>
              </>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="p-6 text-sm text-parchment/80">
          <p>
            {side === 'oblivion'
              ? 'Potions information is unavailable for this ingredient.'
              : 'Real-world uses are unavailable for this ingredient.'}
          </p>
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
