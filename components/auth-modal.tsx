'use client'

import { useEffect, useRef, useState } from 'react'
import { useAuth, type AuthMode } from '@/components/auth-context'
import { getSupabase, warmSupabase } from '@/lib/supabase/client'

function friendlyAuthError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login credentials')) return 'Incorrect email or password. Please try again.'
  if (m.includes('email not confirmed'))
    return 'Your email is not confirmed yet — check your inbox for the confirmation link.'
  if (m.includes('already registered') || m.includes('already been registered'))
    return 'That email is already registered. Try signing in instead.'
  if (m.includes('password should be at least')) return 'Password must be at least 6 characters.'
  if (m.includes('rate limit') || m.includes('security purposes'))
    return 'Too many attempts — please wait a moment and try again.'
  if (m.includes('unable to validate email')) return 'Please enter a valid email address.'
  return message || 'Something went wrong. Please try again.'
}

export function AuthModal() {
  const { authModal, closeAuth, notify } = useAuth()
  const [mode, setMode] = useState<AuthMode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const emailRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!authModal.open) return
    warmSupabase()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMode(authModal.mode)
    setError(null)
    setInfo(null)
    setEmail('')
    setPassword('')
    setShowPassword(false)
    const t = setTimeout(() => emailRef.current?.focus(), 40)
    return () => clearTimeout(t)
  }, [authModal.open, authModal.mode])

  useEffect(() => {
    if (!authModal.open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuth()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [authModal.open, closeAuth])

  if (!authModal.open) return null

  const switchMode = (next: AuthMode) => {
    setMode(next)
    setError(null)
    setInfo(null)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setInfo(null)
    const cleanEmail = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    setSubmitting(true)
    try {
      const sb = getSupabase()
      if (mode === 'signup') {
        const { data, error: signUpError } = await sb.auth.signUp({
          email: cleanEmail,
          password,
          options: { emailRedirectTo: window.location.origin },
        })
        if (signUpError) {
          setError(friendlyAuthError(signUpError.message))
          return
        }
        if (data.session) {
          closeAuth()
          notify('Welcome to the guild — your grimoire is ready.', 'success')
        } else {
          setMode('signin')
          setPassword('')
          setInfo(
            'Account created. Check your inbox for a confirmation link, then sign in below.',
          )
        }
      } else {
        const { error: signInError } = await sb.auth.signInWithPassword({
          email: cleanEmail,
          password,
        })
        if (signInError) {
          setError(friendlyAuthError(signInError.message))
          return
        }
        closeAuth()
        notify('Welcome back to the grimoire.', 'success')
      }
    } catch {
      setError('Network error — please check your connection and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/75 backdrop-blur-sm"
        onClick={closeAuth}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        className="relative w-full max-w-md overflow-hidden rounded-2xl border border-gold/25 bg-[#100d17] p-6 shadow-[0_30px_80px_rgba(0,0,0,0.7)] sm:p-7"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(70%_100%_at_50%_0%,rgba(217,164,65,0.16),transparent)]" />
        <button
          type="button"
          onClick={closeAuth}
          aria-label="Close sign in dialog"
          className="absolute right-4 top-4 z-10 rounded-full p-1.5 text-parchment/50 transition hover:bg-white/5 hover:text-parchment focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
          </svg>
        </button>

        <div className="relative">
          <p className="text-[10px] font-semibold uppercase tracking-[0.32em] text-gold/75">
            Oblivion Alchemy IRL
          </p>
          <h2 id="auth-title" className="mt-1.5 font-display text-2xl text-parchment">
            {mode === 'signin' ? 'Enter the Grimoire' : 'Join the Guild'}
          </h2>
          <p className="mt-1 text-sm text-parchment/55">
            {mode === 'signin'
              ? 'Sign in to keep favorites across visits.'
              : 'Create an account to save the specimens you love.'}
          </p>
          {authModal.message && (
            <p className="mt-3 rounded-lg border border-gold/20 bg-gold/10 px-3 py-2 text-xs text-gold-light">
              {authModal.message}
            </p>
          )}

          <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl border border-white/5 bg-black/30 p-1">
            {(['signin', 'signup'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => switchMode(m)}
                aria-pressed={mode === m}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 ${
                  mode === m
                    ? 'bg-gold/15 text-gold-light shadow-inner'
                    : 'text-parchment/55 hover:text-parchment'
                }`}
              >
                {m === 'signin' ? 'Sign in' : 'Create account'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            <div>
              <label htmlFor="auth-email" className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.18em] text-parchment/55">
                Email
              </label>
              <input
                ref={emailRef}
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-parchment placeholder:text-parchment/25 transition focus:border-gold/60 focus:outline-none focus:ring-2 focus:ring-gold/20"
              />
            </div>
            <div>
              <label htmlFor="auth-password" className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.18em] text-parchment/55">
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-lg border border-white/10 bg-black/40 px-3.5 py-2.5 pr-11 text-sm text-parchment placeholder:text-parchment/25 transition focus:border-gold/60 focus:outline-none focus:ring-2 focus:ring-gold/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-parchment/45 transition hover:text-parchment focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.2A9.7 9.7 0 0112 5c5 0 8.4 4.4 9.5 7-.4 1-1.2 2.4-2.4 3.7M6.2 6.8C4.4 8.1 3 10 2.5 12c1.1 2.6 4.5 7 9.5 7 1.4 0 2.7-.3 3.9-.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path d="M2.5 12C3.6 9.4 7 5 12 5s8.4 4.4 9.5 7C20.4 14.6 17 19 12 19s-8.4-4.4-9.5-7z" strokeLinejoin="round" />
                      <circle cx="12" cy="12" r="2.6" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {error && (
              <p role="alert" className="rounded-lg border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
                {error}
              </p>
            )}
            {info && (
              <p role="status" className="rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
                {info}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              aria-busy={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-[#e7c172] to-[#b8862f] px-4 py-2.5 text-sm font-semibold text-[#1a1206] shadow-[0_6px_20px_rgba(217,164,65,0.2)] transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-light focus-visible:ring-offset-2 focus-visible:ring-offset-[#100d17] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && (
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
                  <path d="M21 12a9 9 0 00-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              )}
              {submitting
                ? mode === 'signin'
                  ? 'Signing in…'
                  : 'Creating account…'
                : mode === 'signin'
                  ? 'Sign in'
                  : 'Create account'}
            </button>
          </form>

          <p className="mt-4 text-center text-[11px] leading-relaxed text-parchment/55">
            Real email &amp; password authentication, powered by Supabase. No demo accounts.
          </p>
        </div>
      </div>
    </div>
  )
}
