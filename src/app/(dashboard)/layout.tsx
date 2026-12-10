import { Analytics } from '@vercel/analytics/next'

// The root layout already mounts the app-wide <Toaster />; a second one here
// rendered every toast twice.
export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <>
      <div className="font-sans antialiased">
        {children}
      </div>
      <Analytics />
    </>
  )
}
