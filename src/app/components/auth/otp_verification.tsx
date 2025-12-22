"use client"

import type React from "react"

import { useState, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Mail } from "lucide-react"
import { Button } from "@/components/ui/button"
import { SuccessModal } from "../success_modal"
import { OtpInput } from "./otp_input"


function OtpVerificationContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const type = searchParams.get("type") || "signup"
  const email = searchParams.get("email") || "your email"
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

  const getModalType = () => {
    return type === "signup" ? "account-created" : "password-changed"
  }

  const getTitle = () => {
    return type === "signup" ? "Verify your email" : "Reset password?"
  }

  const getDescription = () => {
    if (type === "signup") {
      return "We've sent a verification code to your email. Enter it below to complete your account registration."
    } else {
      return "Enter the code we sent to your email to reset your password."
    }
  }

  const getButtonText = () => {
    return type === "signup" ? "Verify & Create Account" : "Verify & Reset Password"
  }

  return (
    <div className="space-y-5">
      <div className="space-y-2 md:mb-12">
        <h1 className="text-xl font-semibold text-gray-900 mb-4">{getTitle()}</h1>
        <div className="flex items-center gap-2 mb-3">
          <Mail className="w-5 h-5 text-[#6639CA]" />
          <p className="text-gray-500 text-sm">{email}</p>
        </div>
        <p className="text-gray-500 text-sm">{getDescription()}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <OtpInput value={otp} onChange={setOtp} />

        <Button
          type="submit"
          className="w-full h-11 bg-primary hover:bg-primary/90 text-white md:mt-12 md:mb-6"
          disabled={isLoading || otp.length !== 6}
        >
          {isLoading ? "Verifying..." : getButtonText()}
        </Button>
      </form>

      <p className="text-center text-sm text-gray-600">
        Didn&apos;t receive the code?{" "}
        <button onClick={handleResend} className="text-[#FFD101] hover:underline font-medium">
          Resend
        </button>
      </p>

      <SuccessModal
        open={showSuccess}
        onOpenChange={setShowSuccess}
        type={getModalType()}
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
