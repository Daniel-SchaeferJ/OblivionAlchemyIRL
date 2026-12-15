'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { getSupabase, warmSupabase } from '@/lib/supabase/client'
import {
  AuthContext,
  type AuthContextValue,
  type AuthModalState,
  type AuthMode,
  type ToastKind,
  type ToastState,
} from '@/components/auth-context'
import { AuthModal } from '@/components/auth-modal'

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [favorites, setFavorites] = useState<Set<string>>(new Set())
  const [favoritesLoading, setFavoritesLoading] = useState(false)
  const [favoritesLoadedFor, setFavoritesLoadedFor] = useState<string | null>(null)
  const [pendingFavorite, setPendingFavorite] = useState<string | null>(null)
  const [authModal, setAuthModal] = useState<AuthModalState>({ open: false, mode: 'signin' })
  const [toast, setToast] = useState<ToastState | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const notify = useCallback((text: string, kind: ToastKind = 'info') => {
    setToast({ id: Date.now(), text, kind })
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 3600)
  }, [])

  // Session bootstrap + auth state listener
  useEffect(() => {
    warmSupabase()
    const sb = getSupabase()
    let active = true
    sb.auth.getSession().then(({ data }) => {
      if (!active) return
      setUser(data.session?.user ?? null)
      setAuthLoading(false)
    })
    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      setAuthLoading(false)
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [])

  // Load the signed-in user's favorites (RLS limits rows to auth.uid() = user_id)
  useEffect(() => {
    const uid = user?.id
    if (!uid) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFavorites(new Set())
      setFavoritesLoading(false)
      setFavoritesLoadedFor(null)
      return
    }
    let cancelled = false
    setFavoritesLoading(true)
    setFavoritesLoadedFor(null)
    getSupabase()
      .from('favorites')
      .select('plant_slug')
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          notify('Could not load your favorites.', 'error')
        } else {
          setFavorites(new Set((data ?? []).map((row) => row.plant_slug as string)))
        }
        setFavoritesLoading(false)
        setFavoritesLoadedFor(uid)
      })
    return () => {
      cancelled = true
    }
  }, [user?.id, notify])

  const openAuth = useCallback((mode: AuthMode = 'signin', message?: string) => {
    warmSupabase()
    setAuthModal({ open: true, mode, message })
  }, [])

  const closeAuth = useCallback(() => {
    setAuthModal((m) => ({ ...m, open: false }))
  }, [])

  const signOut = useCallback(async () => {
    await getSupabase().auth.signOut()
    setPendingFavorite(null)
    notify('Signed out. Your grimoire is safe until next time.', 'info')
  }, [notify])

  const toggleFavorite = useCallback(
    (slug: string) => {
      if (!user) {
        setPendingFavorite(slug)
        openAuth('signin', 'Sign in to save favorites to your grimoire.')
        return
      }
      const has = favorites.has(slug)
      // Optimistic update
      setFavorites((prev) => {
        const next = new Set(prev)
        if (has) next.delete(slug)
        else next.add(slug)
        return next
      })
      const sb = getSupabase()
      const query = has
        ? sb.from('favorites').delete().eq('user_id', user.id).eq('plant_slug', slug)
        : sb.from('favorites').insert({ user_id: user.id, plant_slug: slug })
      query.then(({ error }) => {
        if (error) {
          // Revert on failure
          setFavorites((prev) => {
            const next = new Set(prev)
            if (has) next.add(slug)
            else next.delete(slug)
            return next
          })
          notify(has ? 'Could not remove that favorite.' : 'Could not save that favorite.', 'error')
        } else {
          notify(has ? 'Removed from your grimoire.' : 'Added to your grimoire.', has ? 'info' : 'success')
        }
      })
    },
    [user, favorites, openAuth, notify],
  )

  // If an anonymous visitor tried to favorite a card, finish that action AFTER their favorites
  // have finished loading (otherwise the initial fetch could overwrite the optimistic add).
  useEffect(() => {
    if (!user || favoritesLoadedFor !== user.id || !pendingFavorite) return
    const slug = pendingFavorite
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPendingFavorite(null)
    if (favorites.has(slug)) return
    setFavorites((prev) => new Set(prev).add(slug))
    getSupabase()
      .from('favorites')
      .insert({ user_id: user.id, plant_slug: slug })
      .then(({ error }) => {
        if (error) {
          setFavorites((prev) => {
            const next = new Set(prev)
            next.delete(slug)
            return next
          })
          notify('Could not save that favorite.', 'error')
        } else {
          notify('Saved to your grimoire.', 'success')
        }
      })
  }, [user, favoritesLoadedFor, pendingFavorite, favorites, notify])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authLoading,
      favorites,
      favoritesLoading,
      authModal,
      toast,
      toggleFavorite,
      openAuth,
      closeAuth,
      signOut,
      notify,
    }),
    [user, authLoading, favorites, favoritesLoading, authModal, toast, toggleFavorite, openAuth, closeAuth, signOut, notify],
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
      <AuthModal />
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-full border px-4 py-2 text-sm shadow-2xl backdrop-blur-md ${
            toast.kind === 'error'
              ? 'border-rose-400/30 bg-rose-950/90 text-rose-100'
              : toast.kind === 'success'
                ? 'border-emerald-400/30 bg-emerald-950/90 text-emerald-100'
                : 'border-gold/30 bg-[#14101c]/95 text-parchment'
          }`}
        >
          {toast.text}
        </div>
      )}
    </AuthContext.Provider>
  )
}
