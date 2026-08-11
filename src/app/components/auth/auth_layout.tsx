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
    <div className="relative min-h-screen w-full flex items-center justify-center p-4 overflow-hidden">
      {/* Rotating background photos + their position dots */}
      <AuthBackgroundCarousel />

      {/* Floated over the photo — the auth pages have no nav to host it. */}
      <div className="absolute top-5 right-5 z-20">
        <ThemeToggle className="bg-surface/85 text-strong border-hairline border backdrop-blur" />
      </div>

      {/* Auth Card */}
      <div className="relative z-10 w-full max-w-[556px]">
        <div className="bg-card rounded-2xl shadow-2xl p-6 sm:p-8 md:py-12 md:px-16">
          {!shouldHideLogo && (
            <div className="text-strong flex gap-1">
              <Logo className="h-[38px] w-[38px] lg:h-[41.84px] lg:w-[41.84px]" />
              <span className="text-lg font-medium sm:text-xl lg:text-[32px]">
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
