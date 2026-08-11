"use client"

import { useEffect, useState, Suspense } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import Link from "next/link"
import { CheckCircle2, XCircle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { authService } from "@/lib/auth"

function VerifyEmailContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const token = searchParams.get("token")

  const [status, setStatus] = useState<"loading" | "success" | "error">(token ? "loading" : "error")
  const [errorMessage, setErrorMessage] = useState(token ? "" : "No verification token provided. Please use the link sent to your email.")

  useEffect(() => {
    if (!token) {
      return
    }

    const verify = async () => {
      try {
        await authService.verifyEmail({ token })
        setStatus("success")
      } catch (err: unknown) {
        setStatus("error")
        setErrorMessage(err instanceof Error ? err.message : "Failed to verify email. The link might be expired or invalid.")
      }
    }

    verify()
  }, [token])

  return (
    <div className="flex flex-col items-center justify-center space-y-6 py-8 text-center min-h-[300px]">
      {status === "loading" && (
        <>
          <Loader2 className="h-12 w-12 text-primary animate-spin" />
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold text-card-foreground">Verifying your email</h1>
            <p className="text-muted-foreground text-sm max-w-sm">
              Please wait while we confirm your email address...
            </p>
          </div>
        </>
      )}

      {status === "success" && (
        <>
          <div className="bg-green-100 p-3 rounded-full">
            <CheckCircle2 className="h-12 w-12 text-green-600" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold text-card-foreground">Email Verified!</h1>
            <p className="text-muted-foreground text-sm max-w-sm">
              Your email address has been successfully verified. You can now sign in to your account.
            </p>
          </div>
          <Button 
            className="w-full mt-6 h-11 bg-primary hover:bg-primary/90"
            onClick={() => router.push("/login")}
          >
            Continue to Login
          </Button>
        </>
      )}

      {status === "error" && (
        <>
          <div className="bg-destructive/15 p-3 rounded-full">
            <XCircle className="h-12 w-12 text-destructive" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold text-card-foreground">Verification Failed</h1>
            <p className="text-muted-foreground text-sm max-w-sm">
              {errorMessage}
            </p>
          </div>
          <Button 
            asChild
            className="w-full mt-6 h-11 bg-primary hover:bg-primary/90"
          >
            <Link href="/login">Return to Login</Link>
          </Button>
        </>
      )}
    </div>
  )
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={
      <div className="flex flex-col items-center justify-center space-y-4 py-8 text-center min-h-[300px]">
        <Loader2 className="h-12 w-12 text-primary animate-spin" />
      </div>
    }>
      <VerifyEmailContent />
    </Suspense>
  )
}
