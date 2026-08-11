"use client"

import type { ReactNode } from "react"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { ThemeToggle } from "@/app/components/shared/theme-toggle"

interface AuthLayoutProps {
  children: ReactNode
}

const authSteps = [
  { path: "/register", index: 0 },
  { path: "/login", index: 0 },
  { path: "/forgot-password", index: 1 },
  { path: "/otp-verification", index: 1 },
  { path: "/reset-password", index: 2 },
  { path: "/new-password", index: 2 },
]

const hideLogoPaths = ["/forgot_password", "/reset_password", "/email_verification", "/new_password"]

export function AuthLayout({ children }: AuthLayoutProps) {
  const pathname = usePathname()
  const currentStep = authSteps.find((step) => step.path === pathname)?.index ?? 0
  const shouldHideLogo = hideLogoPaths.includes(pathname)

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center p-4 overflow-hidden">
      {/* Background Image */}
      <div className="absolute inset-0 z-0">
        <Image src="/woman-in-green-sweater-sitting-on-gray-couch-moder.jpg" alt="Background" fill className="object-cover" priority />
        {/* Darker scrim in dark mode so the card doesn't glow against a bright photo. */}
        <div className="absolute inset-0 bg-black/20 dark:bg-black/55" />
      </div>

      {/* Floated over the photo — the auth pages have no nav to host it. */}
      <div className="absolute top-5 right-5 z-20">
        <ThemeToggle className="bg-surface/85 text-strong border-hairline border backdrop-blur" />
      </div>

      <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-1 flex items-center gap-0.5">
        <div
          className={`w-5 h-5 rounded-full transition-all duration-500 ${
            currentStep === 0 ? "bg-white/90 shadow-[0_0_30px_10px_rgba(255,255,255,0.4)]" : "bg-white/30 h-4 w-4"
          }`}
        />
        <div
          className={`w-5 h-5 rounded-full transition-all duration-500 ${
            currentStep === 1 ? "bg-white/90 shadow-[0_0_30px_10px_rgba(255,255,255,0.4)]" : "bg-white/30 h-4 w-4"
          }`}
        />
        <div
          className={`w-5 h-5 rounded-full transition-all duration-500 ${
            currentStep === 2 ? "bg-white/90 shadow-[0_0_30px_10px_rgba(255,255,255,0.4)]" : "bg-white/30 h-4 w-4"
          }`}
        />
      </div>

      {/* Auth Card */}
      <div className="relative z-10 w-full max-w-[556px]">
        <div className="bg-card rounded-2xl shadow-2xl p-6 sm:p-8 md:py-12 md:px-16">
          {!shouldHideLogo && (
            <div className="flex gap-1">
              <Image
                src="/F_logo.svg"
                alt="Fetchit logo"
                width={38}
                height={38}
                className="lg:h-[41.84px] lg:w-[41.84px]"
              />
              <span className="text-strong text-lg font-medium sm:text-xl lg:text-[32px]">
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
