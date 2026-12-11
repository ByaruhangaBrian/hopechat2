import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest, type NextFetchEvent } from 'next/server'
import { captureSessionIfDue } from '@/lib/analytics/session'
import { getConsentGateDecision } from '@/lib/consent/check'
import { APP_HOST, DOCS_HOST, DOCS_LEGACY_HOST, LANDING_HOSTS } from '@/lib/site'

// Subdomain zones. All three share one deployment; the proxy splits them:
// - apex (hopechat.net, www.hopechat.net) → marketing landing page
// - app.hopechat.net                      → the business app (dashboard + auth)
// - docs.hopechat.net                     → the documentation site
// Host constants live in src/lib/site.ts (shared with robots/sitemap).

// Per-host metadata routes (src/app/robots.ts, sitemap.ts) must be served
// as-is on the docs host rather than rewritten under /docs.
const ROOT_METADATA_PATHS = new Set(['/robots.txt', '/sitemap.xml'])

// Paths that belong to the app zone. Requests for these coming in on the
// landing domain are redirected to app.hopechat.net.
const APP_PATHS = [
  '/dashboard', '/inbox', '/contacts', '/pipelines', '/broadcasts',
  '/automations', '/settings', '/onboarding', '/menus', '/ai',
  '/login', '/signup', '/forgot-password', '/consent', '/receipt', '/mfa',
]

function withHost(pathname: string, search: string, host: string): NextResponse {
  return NextResponse.redirect(new URL(`${pathname}${search}`, `https://${host}`))
}

export async function proxy(request: NextRequest, event: NextFetchEvent) {
  const hostname = request.nextUrl.hostname
  const { pathname, search } = request.nextUrl

  // ──────────────────────────────────────────────────────────────
  // Docs zone: rewrite /x → /docs/x, skip auth.
  // Vercel routes the docs subdomain to this deployment.
  // ──────────────────────────────────────────────────────────────
  if (hostname === DOCS_HOST || hostname === DOCS_LEGACY_HOST) {
    if (!pathname.startsWith('/docs') && !ROOT_METADATA_PATHS.has(pathname)) {
      const rewritten = request.nextUrl.clone()
      rewritten.pathname = `/docs${pathname === '/' ? '' : pathname}`
      return NextResponse.rewrite(rewritten)
    }
    return NextResponse.next({ request })
  }

  // ──────────────────────────────────────────────────────────────
  // App zone
  // ──────────────────────────────────────────────────────────────
  const isAppZoneBareRoot = hostname === APP_HOST && pathname === '/'
  if (hostname === APP_HOST && pathname.startsWith('/docs')) {
    return withHost(pathname, search, DOCS_HOST)
  }
  // Bare "/" on the app host resolves to the dashboard home. Mutating the
  // request before the auth checks lets the existing protected-path logic
  // decide (anonymous visitors are sent to /login on this host). The mutation
  // is carried by NextResponse.next({ request }) and does not re-run proxy.
  if (isAppZoneBareRoot) {
    request.nextUrl.pathname = '/dashboard'
  }

  // ──────────────────────────────────────────────────────────────
  // Landing zone: keep the app and docs off the landing domain.
  // ──────────────────────────────────────────────────────────────
  if (LANDING_HOSTS.has(hostname)) {
    if (APP_PATHS.some((p) => pathname.startsWith(p))) {
      return withHost(pathname, search, APP_HOST)
    }
    if (pathname.startsWith('/docs')) {
      return withHost(pathname, search, DOCS_HOST)
    }
  }

  // ──────────────────────────────────────────────────────────────
  // Everything below is the existing auth proxy, unchanged.
  // ──────────────────────────────────────────────────────────────
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  // Two-factor gate. Once an account has an authenticator app, every page
  // and API call needs a session that passed the code check (aal2). Super
  // admins can also be forced to set one up with ADMIN_MFA_REQUIRED=true.
  // Webhooks and crons carry no user session, so they never hit this.
  if (user && needsMfaCheck(request.nextUrl.pathname)) {
    const path = request.nextUrl.pathname
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    const isAdminArea = path.startsWith('/admin') || path.startsWith('/api/admin')
    const mustVerify = aal?.nextLevel === 'aal2' && aal.currentLevel !== 'aal2'
    const mustEnroll =
      isAdminArea &&
      user.app_metadata?.is_superadmin === true &&
      process.env.ADMIN_MFA_REQUIRED === 'true' &&
      aal?.nextLevel !== 'aal2'
    if (mustVerify || mustEnroll) {
      if (path.startsWith('/api/')) {
        return NextResponse.json({ error: 'Two-factor verification required' }, { status: 401 })
      }
      const url = request.nextUrl.clone()
      url.pathname = '/mfa'
      url.search = `?next=${encodeURIComponent(path + request.nextUrl.search)}`
      return NextResponse.redirect(url)
    }
  }

  // Admin pages - redirect to dashboard if not superadmin
  if (request.nextUrl.pathname.startsWith('/admin')) {
    const isSuperadmin = user?.app_metadata?.is_superadmin === true;
    if (!isSuperadmin) {
      const url = request.nextUrl.clone()
      url.pathname = '/dashboard'
      return NextResponse.redirect(url)
    }
  }

  // Auth pages - redirect to dashboard if already logged in
  if (user && (
    request.nextUrl.pathname === '/login' ||
    request.nextUrl.pathname === '/signup' ||
    request.nextUrl.pathname === '/forgot-password'
  )) {
    const url = request.nextUrl.clone()
    url.pathname = '/dashboard'
    return NextResponse.redirect(url)
  }

  // Protected pages - redirect to login if not authenticated
  const protectedPaths = ['/dashboard', '/inbox', '/contacts', '/pipelines', '/broadcasts', '/automations', '/settings', '/onboarding', '/consent', '/receipt', '/mfa']
  if (!user && protectedPaths.some(path => request.nextUrl.pathname.startsWith(path))) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  // Consent gate (after auth): tenanted users with consent_state='required'
  // who have not accepted the current legal versions are redirected away from
  // all dashboard app paths. The consent screen itself (/consent) is not part
  // of this list, so the redirect never loops. `soft` tenants and users who
  // have accepted pass through untouched.
  const gatedAppPaths = ['/dashboard', '/inbox', '/contacts', '/pipelines', '/broadcasts', '/automations', '/settings', '/onboarding', '/menus', '/ai']
  if (user && gatedAppPaths.some(path => request.nextUrl.pathname.startsWith(path))) {
    const decision = await getConsentGateDecision(supabase, user.id)
    if (decision === 'blocked') {
      const url = request.nextUrl.clone()
      url.pathname = '/consent'
      return NextResponse.redirect(url)
    }
  }

  // API routes that need auth (not webhooks)
  if (!user && request.nextUrl.pathname.startsWith('/api/whatsapp/') &&
      !request.nextUrl.pathname.includes('/webhook')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Session capture: authenticated page navigations only (not API calls),
  // throttled to once per 60s, fire-and-forget inside event.waitUntil.
  if (user && !request.nextUrl.pathname.startsWith('/api/')) {
    captureSessionIfDue(request, event, supabaseResponse, user.id)
  }

  return supabaseResponse
}

// Pages a half-signed-in (password only) session may still open.
const MFA_EXEMPT_PREFIXES = ['/mfa', '/auth/', '/login', '/signup', '/forgot-password', '/privacy', '/terms', '/request-demo', '/docs', '/manifest', '/icon', '/opengraph-image', '/sw.js', '/robots.txt', '/sitemap.xml']

function needsMfaCheck(path: string): boolean {
  if (path === '/') return false
  return !MFA_EXEMPT_PREFIXES.some((p) => path === p || path.startsWith(p))
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
