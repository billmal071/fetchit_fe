"use client"

import type React from "react"

import { useState, Suspense } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { OtpInput } from "./otp_input"


function ResetPasswordContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const email = searchParams.get("email") || ""
  const [isLoading, setIsLoading] = useState(false)
  const [code, setCode] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (code.length !== 6) return
    setIsLoading(true)
    await new Promise((resolve) => setTimeout(resolve, 1000))
    setIsLoading(false)
    router.push("/new-password?code=" + code)
  }

  const handleResend = async () => {
    await new Promise((resolve) => setTimeout(resolve, 500))
  }

  return (
    <div className="space-y-5">
      <Link
        href="/forgot-password"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </Link>

      <div className="space-y-2 text-center">
        <h1 className="text-xl font-semibold text-card-foreground">Check your email</h1>
        <p className="text-muted-foreground text-sm">
          We&apos;ve sent a password reset code to{" "}
          <span className="font-medium text-card-foreground">{email || "your email"}</span>
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <OtpInput value={code} onChange={setCode} />

        <Button
          type="submit"
          className="w-full h-11 bg-primary hover:bg-primary/90"
          disabled={isLoading || code.length !== 6}
        >
          {isLoading ? "Verifying..." : "Continue"}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Didn&apos;t receive the code?{" "}
        <button onClick={handleResend} className="text-primary hover:underline font-medium">
          Resend
        </button>
      </p>
    </div>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-40">Loading...</div>}>
      <ResetPasswordContent />
    </Suspense>
  )
}
