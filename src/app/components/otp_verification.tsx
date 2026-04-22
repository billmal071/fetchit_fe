"use client"

import type React from "react"
import { useState, Suspense } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { ArrowLeft, Mail } from "lucide-react"
import { toast } from "sonner"
import { authService } from "@/lib/auth"

function EmailVerificationContent() {
  const searchParams = useSearchParams()
  const type = searchParams.get("type") || "signup"
  const email = searchParams.get("email")
  const [isResending, setIsResending] = useState(false)

  const handleResend = async () => {
    // If we have an email in the query params, use it.
    // If not, we might not be able to resend easily without user input, but we'll try tracking it or prompt user.
    if (!email) {
      toast.error("Email address is missing. Please try signing up again or logging in to trigger a new email.")
      return
    }

    setIsResending(true)
    try {
      await authService.otp({ email })
      toast.success("Verification email resent successfully. Please check your inbox.")
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to resend verification email. Please try again.")
    } finally {
      setIsResending(false)
    }
  }

  return (
    <div className="space-y-5">
      <Link
        href={type === "signup" ? "/sign-up" : "/forgot-password"}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </Link>

      <div className="flex flex-col items-center justify-center space-y-4 py-8 text-center">
        <div className="bg-primary/10 p-4 rounded-full">
          <Mail className="h-10 w-10 text-primary" />
        </div>
        <h1 className="text-2xl font-semibold text-card-foreground">Check your email</h1>
        <p className="text-muted-foreground text-sm max-w-sm">
          We&apos;ve sent a verification link{email ? ` to ${email}` : ""}. 
          Please check your inbox and click the link to verify your account.
        </p>
      </div>

      <div className="pt-6 space-y-4">
        <Link 
          href="/login" 
          className="block w-full text-center bg-primary hover:bg-primary/90 text-primary-foreground font-medium py-3 rounded-md transition-colors"
        >
          Proceed to Login
        </Link>
        <div className="text-center text-sm text-muted-foreground">
          Didn&apos;t receive the email?{" "}
          <button 
            onClick={handleResend} 
            disabled={isResending}
            className="text-primary hover:underline font-medium disabled:opacity-50"
          >
            {isResending ? "Resending..." : "Resend link"}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function OtpVerificationPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-40">Loading...</div>}>
      <EmailVerificationContent />
    </Suspense>
  )
}
