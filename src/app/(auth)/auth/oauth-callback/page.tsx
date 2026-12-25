"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import {
  claimSession,
  clearTokensIfHeldBy,
  sessionStillHeldBy,
  setTokens,
  type SessionClaim,
} from "@/lib/api-client"
import { userService } from "@/lib/user"
import { destinationAfterLogin, markPending } from "@/lib/onboarding"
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
    // The backend stamps `lastLoginAt` before this redirect fires, so by the
    // time we can call getMe() a brand-new signup already looks like a
    // returning user to needsRoleSelection's usual fallback. isNewUser is the
    // explicit signal that replaces it for this path.
    const isNewUser = params.get("isNewUser") === "true"

    // Remove the tokens from the address bar and browser history.
    window.history.replaceState(null, "", window.location.pathname)

    // Forget any previous account's cached data before loading this one.
    session.startSession()

    // The session this callback installed, if it got that far. Storage is
    // shared with every tab, so a newer sign-in can replace it while /users/me
    // is in flight; from then on the stored credentials belong to that
    // sign-in, not to this one.
    const claim: SessionClaim | null =
      accessToken && refreshToken ? (setTokens(accessToken, refreshToken), claimSession()) : null

    // This attempt lost to a newer sign-in: leave its credentials alone and
    // carry on as the account that is signed in now.
    const followCurrentSession = () =>
      userService
        .getMe()
        .then((user) => {
          session.startSession(user)
          router.replace(destinationAfterLogin(user))
        })
        .catch(() => router.replace("/login"))

    const signIn = claim ? userService.getMe() : Promise.reject(new Error("missing-tokens"))

    signIn
      .then((user) => {
        if (claim && !sessionStillHeldBy(claim)) return followCurrentSession()
        session.startSession(user)
        if (isNewUser) markPending(user.id)
        router.replace(destinationAfterLogin(user))
      })
      .catch(() => {
        if (!claim) {
          // Nothing was installed, so whatever session is stored is not this
          // attempt's to clear.
          setError("Google sign-in did not complete. Please try again.")
          return
        }
        // Only a session this callback still holds is cleared. A refusal
        // because another account signed in (SessionChangedError) lands here
        // with that account's tokens stored.
        if (!clearTokensIfHeldBy(claim)) return followCurrentSession()
        setError("We couldn't load your account after Google sign-in. Please try again.")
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
