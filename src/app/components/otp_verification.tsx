"use client"

import type React from "react"

import { useState, Suspense } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { OtpInput } from "./auth/otp_input"
import { SuccessModal } from "./success_modal"

function OtpVerificationContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const type = searchParams.get("type") || "signup"
  const [isLoading, setIsLoading] = useState(false)
  const [otp, setOtp] = useState("")
  const [showSuccess, setShowSuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (otp.length !== 6) return
    setIsLoading(true)
    await new Promise((resolve) => setTimeout(resolve, 1000))
    setIsLoading(false)
    setShowSuccess(true)
  }

  const handleResend = async () => {
    await new Promise((resolve) => setTimeout(resolve, 500))
  }

  const handleContinue = () => {
    setShowSuccess(false)
    router.push("/login")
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

      <div className="space-y-2 text-center">
        <h1 className="text-xl font-semibold text-card-foreground">Verify your email</h1>
        <p className="text-muted-foreground text-sm">We&apos;ve sent a 6-digit verification code to your email address.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <OtpInput value={otp} onChange={setOtp} />

        <Button
          type="submit"
          className="w-full h-11 bg-primary hover:bg-primary/90"
          disabled={isLoading || otp.length !== 6}
        >
          {isLoading ? "Verifying..." : "Verify Email"}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Didn&apos;t receive the code?{" "}
        <button onClick={handleResend} className="text-primary hover:underline font-medium">
          Resend
        </button>
      </p>

      <SuccessModal
        open={showSuccess}
        onOpenChange={setShowSuccess}
        type="account-created"
        onContinue={handleContinue}
      />
    </div>
  )
}

export default function OtpVerificationPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-40">Loading...</div>}>
      <OtpVerificationContent />
    </Suspense>
  )
}
