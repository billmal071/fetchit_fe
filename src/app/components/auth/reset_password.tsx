"use client"

import { useState, Suspense } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Eye, EyeOff } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { authService } from "@/lib/auth"
import { ApiError } from "@/lib/api-client"
import { resetPasswordSchema, type ResetPasswordFormData } from "@/lib/validations/auth"

/**
 * Landing page for the link in the password reset email:
 * `/auth/reset-password?token=…` (built by the API's PasswordResetService).
 */
function ResetPasswordContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get("token") ?? ""
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
    mode: "onChange",
  })

  const onSubmit = async (data: ResetPasswordFormData) => {
    setError(null)
    setIsLoading(true)
    try {
      await authService.resetPassword({ token, ...data })
      toast.success("Password updated. Please sign in with your new password.")
      router.replace("/login")
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not reset your password. The link may have expired — request a new one."
      )
    } finally {
      setIsLoading(false)
    }
  }

  if (!token) {
    return (
      <div className="space-y-5 text-center">
        <h1 className="text-xl font-semibold text-card-foreground">Reset link is invalid</h1>
        <p className="text-muted-foreground text-sm">
          This page needs the link from your password reset email. Request a new link and try again.
        </p>
        <Link href="/forgot_password" className="font-medium text-strong underline">
          Request a new reset link
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <h1 className="text-xl font-semibold text-card-foreground">Choose a new password</h1>
        <p className="text-muted-foreground text-sm">
          Use at least 8 characters with an uppercase letter, a lowercase letter, a number and a symbol.
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-2">
          <Label htmlFor="password" className="text-sm text-strong">
            New password
          </Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? "password-error" : undefined}
              className="border-border h-11 pr-10"
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="text-muted-foreground absolute top-1/2 right-3 -translate-y-1/2"
            >
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
          {errors.password && (
            <p id="password-error" className="text-sm text-destructive">
              {errors.password.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirmPassword" className="text-sm text-strong">
            Confirm new password
          </Label>
          <Input
            id="confirmPassword"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            aria-invalid={Boolean(errors.confirmPassword)}
            aria-describedby={errors.confirmPassword ? "confirm-password-error" : undefined}
            className="border-border h-11"
            {...register("confirmPassword")}
          />
          {errors.confirmPassword && (
            <p id="confirm-password-error" className="text-sm text-destructive">
              {errors.confirmPassword.message}
            </p>
          )}
        </div>

        <Button
          type="submit"
          className="bg-primary hover:bg-primary/90 h-11 w-full"
          disabled={isLoading}
        >
          {isLoading ? "Updating..." : "Update password"}
        </Button>
      </form>

      <div className="border-b border-hairline"></div>

      <Link
        href="/login"
        className="flex items-center justify-center font-medium text-strong underline"
      >
        Back to login
      </Link>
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
