import type React from "react"
import { AuthLayout } from "../components/auth/auth_layout"


export default function AuthRootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <AuthLayout>{children}</AuthLayout>
}
