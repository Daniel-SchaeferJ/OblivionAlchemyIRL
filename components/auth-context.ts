'use client'

import { createContext, useContext } from 'react'
import type { User } from '@supabase/supabase-js'

export type AuthMode = 'signin' | 'signup'
export type ToastKind = 'success' | 'error' | 'info'

export interface AuthModalState {
  open: boolean
  mode: AuthMode
  message?: string
}

export interface ToastState {
  id: number
  text: string
  kind: ToastKind
}

export interface AuthContextValue {
  user: User | null
  authLoading: boolean
  favorites: Set<string>
  favoritesLoading: boolean
  authModal: AuthModalState
  toast: ToastState | null
  toggleFavorite: (slug: string) => void
  openAuth: (mode?: AuthMode, message?: string) => void
  closeAuth: () => void
  signOut: () => Promise<void>
  notify: (text: string, kind?: ToastKind) => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
