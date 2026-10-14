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
  const isPasswordReset = type === "password"
  const email = searchParams.get("email")
  const [isResending, setIsResending] = useState(false)

  const handleResend = async () => {
    if (!email) {
      toast.error(
        isPasswordReset
          ? "Email address is missing. Please request a new reset link."
          : "Email address is missing. Please try signing up again or logging in to trigger a new email."
      )
      return
    }

    setIsResending(true)
    try {
      // A password reset must resend the reset link, not an account
      // verification email.
      if (isPasswordReset) {
        await authService.forgotPassword(email)
        toast.success("Reset link resent. Please check your inbox.")
      } else {
        await authService.otp({ email })
        toast.success("Verification email resent successfully. Please check your inbox.")
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to resend the email. Please try again.")
    } finally {
      setIsResending(false)
    }
  }

  return (
    <div className="space-y-5">
      <Link
        href={isPasswordReset ? "/forgot_password" : "/register"}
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
          {isPasswordReset
            ? `If an account exists${email ? ` for ${email}` : ""}, we've sent a password reset link. Click the link in the email to choose a new password.`
            : `We've sent a verification link${email ? ` to ${email}` : ""}. Please check your inbox and click the link to verify your account.`}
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
