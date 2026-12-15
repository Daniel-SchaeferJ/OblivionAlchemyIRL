'use client'

import { useAuth } from '@/components/auth-context'

export function SiteHeader() {
  const { user, authLoading, favorites, openAuth, signOut } = useAuth()

  return (
    <header className="sticky top-0 z-40 border-b border-gold/15 bg-[#08070c]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
        <a
          href="#top"
          className="group flex shrink-0 items-center gap-2 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 sm:gap-3"
        >
          <span className="relative flex h-9 w-9 items-center justify-center rounded-full border border-gold/35 bg-gold/10 shadow-[0_0_22px_rgba(217,164,65,0.18)]">
            <svg viewBox="0 0 24 24" className="h-5 w-5 text-gold-light" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M12 3c2.2 2.4 3.6 4.8 3.6 7.4 0 2.5-1.5 4.4-3.6 6.1-2.1-1.7-3.6-3.6-3.6-6.1C8.4 7.8 9.8 5.4 12 3z" strokeLinejoin="round" />
              <path d="M12 16.5V21M8.5 19.2c.8-1 2-1.7 3.5-2 1.5.3 2.7 1 3.5 2" strokeLinecap="round" />
            </svg>
          </span>
          <span className="flex flex-col whitespace-nowrap leading-tight max-[359px]:hidden">
            <span className="font-display text-[12px] font-semibold tracking-[0.07em] text-parchment sm:text-[15px] sm:tracking-[0.14em]">
              OBLIVION ALCHEMY
            </span>
            <span className="text-[8px] font-medium uppercase tracking-[0.26em] text-gold/70 sm:text-[9px] sm:tracking-[0.42em]">
              IRL · Flora Codex
            </span>
          </span>
        </a>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {authLoading ? (
            <span className="h-8 w-24 animate-pulse rounded-full bg-white/5" aria-hidden="true" />
          ) : user ? (
            <>
              <span
                className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 pl-1 pr-3 text-xs text-parchment/70 sm:flex"
                title={user.email ?? 'Signed in'}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gold/20 text-[10px] font-bold uppercase text-gold-light">
                  {(user.email ?? '?').charAt(0)}
                </span>
                <span className="max-w-[150px] truncate">{user.email}</span>
              </span>
              <span
                className="flex items-center gap-1.5 rounded-full border border-rose-300/20 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-100"
                aria-label={`${favorites.size} favorites`}
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
                  <path d="M12 20.5s-7.5-4.6-9.3-8.6C1.2 8.3 3.3 4.9 6.8 4.9c2 0 3.8 1.1 5.2 3 1.4-1.9 3.2-3 5.2-3 3.5 0 5.6 3.4 4.1 7-1.8 4-9.3 8.6-9.3 8.6z" />
                </svg>
                {favorites.size}
              </span>
              <button
                type="button"
                onClick={signOut}
                className="rounded-full border border-white/10 px-3 py-1.5 text-xs font-medium text-parchment/65 transition hover:border-gold/40 hover:text-parchment focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openAuth('signin')}
                className="whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium text-parchment/70 transition hover:text-parchment focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 sm:px-3.5 sm:text-sm"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => openAuth('signup')}
                className="whitespace-nowrap rounded-full border border-gold/40 bg-gold/10 px-2.5 py-1.5 text-xs font-semibold text-gold-light transition hover:bg-gold/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light sm:px-3.5 sm:text-sm"
              >
                Create account
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
