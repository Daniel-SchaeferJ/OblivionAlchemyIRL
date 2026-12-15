'use client'

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | undefined
let warmedUrl: string | undefined

function supabaseConfig(): { url: string; key: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) {
    throw new Error('Supabase environment variables are not configured.')
  }
  return { url, key }
}

/**
 * Lazily-created browser Supabase client (anon key only — never the service role key).
 * Uses localStorage session persistence (no cookie round-trips) and skips URL session
 * detection so signing in is a single POST to /auth/v1/token.
 */
export function getSupabase(): SupabaseClient {
  if (!client) {
    const { url, key } = supabaseConfig()
    client = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        storageKey: 'oblivion-alchemy-auth',
      },
    })
  }
  return client
}

/**
 * Open the TLS connection to Supabase ahead of time (DNS + TCP + TLS handshake)
 * so the first sign-in request doesn't pay for it. Safe to call repeatedly.
 */
export function warmSupabase(): void {
  try {
    const { url, key } = supabaseConfig()
    if (warmedUrl === url) return
    warmedUrl = url
    void fetch(`${url}/auth/v1/health`, {
      cache: 'no-store',
      headers: { apikey: key },
    }).catch(() => {})
  } catch {
    // Missing env vars will surface when getSupabase() is used.
  }
}
