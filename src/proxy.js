// src/proxy.js
import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'

export async function proxy(request) {
  // Must be set on the REQUEST headers, not response headers, for
  // headers() inside Server Components to see it downstream.
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-pathname', request.nextUrl.pathname)

  let response = NextResponse.next({
    request: { headers: requestHeaders },
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          // Write refreshed tokens to the REQUEST (so Server Components in this same
          // request see them) and to the RESPONSE (so the browser stores them).
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request: { headers: requestHeaders } })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Validates the session and refreshes it when it is about to expire
  const { data: { user } } = await supabase.auth.getUser()

  // Signed-out visitors never reach the app area
  if (!user) {
    const loginUrl = request.nextUrl.clone()
    loginUrl.pathname = '/accounts/login'
    loginUrl.search = ''
    return NextResponse.redirect(loginUrl)
  }

  return response
}

export const config = {
  // ":path*" matches zero or more segments, so this also covers /dashboard itself
  matcher: ['/dashboard/:path*'],
}