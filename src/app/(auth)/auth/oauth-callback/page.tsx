"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { clearTokens, setTokens } from "@/lib/api-client"
import { userService } from "@/lib/user"
import { destinationAfterLogin } from "@/lib/onboarding"
import { useSessionCache } from "@/hooks/use-user"

/**
 * Where the API sends the browser after Google sign-in:
 * `/auth/oauth-callback#accessToken=…&refreshToken=…`.
 * The tokens are in the URL fragment so they never reach a server log; read
 * them, strip them from the address bar, then route like a password login.
 */
export default function OAuthCallbackPage() {
  const router = useRouter()
  const session = useSessionCache()
  const [error, setError] = useState<string | null>(null)
  const handled = useRef(false)

  useEffect(() => {
    if (handled.current) return
    handled.current = true

    const params = new URLSearchParams(window.location.hash.slice(1))
    const accessToken = params.get("accessToken")
    const refreshToken = params.get("refreshToken")

    // Remove the tokens from the address bar and browser history.
    window.history.replaceState(null, "", window.location.pathname)

    // Forget any previous account's cached data before loading this one.
    session.startSession()

    const signIn =
      accessToken && refreshToken
        ? (setTokens(accessToken, refreshToken), userService.getMe())
        : Promise.reject(new Error("missing-tokens"))

    signIn
      .then((user) => {
        session.startSession(user)
        router.replace(destinationAfterLogin(user))
      })
      .catch((err: unknown) => {
        clearTokens()
        setError(
          err instanceof Error && err.message === "missing-tokens"
            ? "Google sign-in did not complete. Please try again."
            : "We couldn't load your account after Google sign-in. Please try again."
        )
      })
  }, [router, session])

  if (error) {
    return (
      <div className="space-y-5 text-center">
        <h1 className="text-xl font-semibold text-card-foreground">Sign-in failed</h1>
        <p role="alert" className="text-muted-foreground text-sm">{error}</p>
        <Link href="/login" className="font-medium text-strong underline">
          Back to login
        </Link>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center gap-3 py-10" role="status">
      <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
      <p className="text-muted-foreground text-sm">Signing you in…</p>
    </div>
  )
}
