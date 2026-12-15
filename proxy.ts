import { NextResponse, type NextRequest } from 'next/server'

/**
 * Lightweight application-level abuse guard (defence in depth alongside the Vercel WAF
 * rate-limit rule configured on the project). It runs before every page/route request and:
 *
 *  1. Blocks vulnerability-scanner user agents and common probe paths outright.
 *  2. Enforces a per-IP burst limit (25 requests / 10 s) and sustained limit (90 / min).
 *  3. Escalates repeat offenders to longer temporary blocks, bounded in duration.
 *  4. Rejects anything other than GET / HEAD / OPTIONS (the site has no write API).
 *
 * State is kept in a bounded in-memory Map — fine for a single instance and for local
 * protection; the platform-level Vercel Firewall rule provides global enforcement.
 */

const MINUTE_MS = 60_000
const BURST_WINDOW_MS = 10_000
const MAX_PER_MINUTE = 90
const MAX_BURST = 25
const BASE_BLOCK_MS = 60_000
const MAX_BLOCK_MS = 15 * 60_000
const MAX_ENTRIES = 5000

type Bucket = {
  minute: number[]
  burst: number[]
  blockedUntil: number
  strikes: number
  lastSeen: number
}

const buckets = new Map<string, Bucket>()

const PROBE_PATH =
  /(?:^|\/)(?:\.env|\.git|\.svn|\.hg|wp-admin|wp-login\.php|wp-content|wp-includes|xmlrpc\.php|phpmyadmin|pma|adminer|vendor|actuator|cgi-bin|\.aws|\.ssh|composer\.(?:json|lock)|package-lock\.json|yarn\.lock|config\.json|server-status|eval-stdin\.php)(?:\/|$|\?|\.)|\/etc\/passwd|\.php(?:\?|$)|\/\.DS_Store/i

const SCANNER_UA =
  /(?:sqlmap|nikto|nmap|masscan|zgrab|acunetix|nessus|openvas|dirbuster|gobuster|wpscan|wfuzz|ffuf|nuclei|sqlninja|havij)/i

function clientIp(request: NextRequest): string {
  const real = request.headers.get('x-real-ip')?.trim()
  if (real) return real
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  return forwarded || '127.0.0.1'
}

function getBucket(ip: string, now: number): Bucket {
  let bucket = buckets.get(ip)
  if (!bucket) {
    if (buckets.size >= MAX_ENTRIES) sweep(now)
    bucket = { minute: [], burst: [], blockedUntil: 0, strikes: 0, lastSeen: now }
    buckets.set(ip, bucket)
  }
  bucket.lastSeen = now
  return bucket
}

function sweep(now: number): void {
  for (const [ip, bucket] of buckets) {
    const stale = now - bucket.lastSeen > 10 * MINUTE_MS && bucket.blockedUntil < now
    if (stale) buckets.delete(ip)
  }
  if (buckets.size >= MAX_ENTRIES) {
    // Still full: drop the oldest half by insertion order so memory stays bounded.
    let dropped = 0
    const target = Math.floor(MAX_ENTRIES / 2)
    for (const ip of buckets.keys()) {
      buckets.delete(ip)
      if (++dropped >= target) break
    }
  }
}

function block(ip: string, bucket: Bucket, now: number, reason: string, status: number): NextResponse {
  bucket.strikes = Math.min(bucket.strikes + 1, 5)
  const duration = Math.min(BASE_BLOCK_MS * 2 ** (bucket.strikes - 1), MAX_BLOCK_MS)
  bucket.blockedUntil = now + duration
  const retryAfter = Math.ceil(duration / 1000)
  return new NextResponse(
    status === 403
      ? 'Forbidden'
      : 'Too many requests. Please slow down and try again shortly.',
    {
      status,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'Retry-After': String(retryAfter),
        'X-Guard-Reason': reason,
      },
    },
  )
}

export function proxy(request: NextRequest) {
  const now = Date.now()
  const ip = clientIp(request)
  const bucket = getBucket(ip, now)

  // 1. Already blocked — fail fast.
  if (bucket.blockedUntil > now) {
    const retryAfter = Math.ceil((bucket.blockedUntil - now) / 1000)
    return new NextResponse('Too many requests. Please slow down and try again shortly.', {
      status: 429,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'Retry-After': String(retryAfter),
        'X-Guard-Reason': 'blocked',
      },
    })
  }

  // 2. Method allow-list: a static codex has no write endpoints.
  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    return new NextResponse('Method Not Allowed', {
      status: 405,
      headers: { Allow: 'GET, HEAD, OPTIONS', 'Cache-Control': 'no-store' },
    })
  }

  if (request.method === 'OPTIONS') {
    return new NextResponse(null, {
      status: 204,
      headers: { Allow: 'GET, HEAD, OPTIONS', 'Cache-Control': 'no-store' },
    })
  }

  // 3. Probe paths and known attack-tool user agents: block immediately, longer each time.
  const path = request.nextUrl.pathname
  const ua = request.headers.get('user-agent') ?? ''
  if (PROBE_PATH.test(path)) {
    return block(ip, bucket, now, 'probe-path', 403)
  }
  if (ua && SCANNER_UA.test(ua)) {
    return block(ip, bucket, now, 'scanner-ua', 403)
  }

  // 4. Sliding-window burst + sustained rate limits.
  bucket.minute = bucket.minute.filter((t) => now - t < MINUTE_MS)
  bucket.burst = bucket.burst.filter((t) => now - t < BURST_WINDOW_MS)
  bucket.minute.push(now)
  bucket.burst.push(now)

  if (bucket.burst.length > MAX_BURST) {
    return block(ip, bucket, now, 'burst', 429)
  }
  if (bucket.minute.length > MAX_PER_MINUTE) {
    return block(ip, bucket, now, 'rate', 429)
  }

  const response = NextResponse.next()
  response.headers.set('X-RateLimit-Limit', String(MAX_PER_MINUTE))
  response.headers.set('X-RateLimit-Remaining', String(Math.max(0, MAX_PER_MINUTE - bucket.minute.length)))
  return response
}

export const config = {
  // Static assets are immutable and served straight from the CDN (and covered by the
  // platform WAF rate-limit rule); the guard watches HTML routes and unknown paths.
  matcher: ['/((?!_next/static|_next/image|images/|icon.svg|favicon.ico).*)'],
}
