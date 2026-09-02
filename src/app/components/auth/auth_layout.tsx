"use client"

import type { ReactNode } from "react"
import { usePathname } from "next/navigation"
import { ThemeToggle } from "@/app/components/shared/theme-toggle"
import { Logo } from "@/app/components/shared/logo"
import { AuthBackgroundCarousel } from "@/app/components/auth/auth-background-carousel"

interface AuthLayoutProps {
  children: ReactNode
}

const hideLogoPaths = ["/forgot_password", "/reset_password", "/email_verification", "/new_password"]

export function AuthLayout({ children }: AuthLayoutProps) {
  const pathname = usePathname()
  const shouldHideLogo = hideLogoPaths.includes(pathname)

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden p-4 py-8">
      {/* Rotating background photos + their position dots */}
      <AuthBackgroundCarousel />

      
      <div className="absolute top-5 right-5 z-20">
        <ThemeToggle className="bg-surface/85 text-strong border-hairline border backdrop-blur" />
      </div>

      {/* Auth Card */}
      {/* The mock draws a 556px card with 48/64px padding, which reads huge on
          a laptop and forces the form to scroll. A conventional auth width with
          even padding keeps the whole card on screen. */}
      <div className="relative z-10 w-full max-w-[440px]">
        <div className="bg-card rounded-2xl shadow-xl p-6 sm:p-8">
          {!shouldHideLogo && (
            <div className="text-strong flex gap-1">
              <Logo className="h-8 w-8" />
              <span className="text-lg font-medium sm:text-xl">
                Fetchit
              </span>
            </div>
          )}

          {children}
        </div>
      </div>
    </div>
  )
}
