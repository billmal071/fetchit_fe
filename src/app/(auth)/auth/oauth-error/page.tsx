"use client"

import { Suspense } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"

/** Codes come from the API's OAuthService.mapErrorToCode. */
const MESSAGES: Record<string, string> = {
  account_exists:
    "An account with this email already exists. Sign in with your email and password instead.",
  account_suspended:
    "This account is not active. Contact support for assistance.",
  oauth_failed: "Google sign-in failed. Please try again.",
}

function OAuthErrorContent() {
  const code = useSearchParams().get("error") ?? "oauth_failed"
  const message = MESSAGES[code] ?? MESSAGES.oauth_failed

  return (
    <div className="space-y-5 text-center">
      <h1 className="text-xl font-semibold text-card-foreground">Sign-in failed</h1>
      <p role="alert" className="text-muted-foreground text-sm">{message}</p>
      <Link href="/login" className="font-medium text-strong underline">
        Back to login
      </Link>
    </div>
  )
}

export default function OAuthErrorPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-40">Loading...</div>}>
      <OAuthErrorContent />
    </Suspense>
  )
}
