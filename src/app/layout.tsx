import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Fonts are vendored in ./fonts rather than pulled with next/font/google.
// next/font/google fetches from fonts.googleapis.com at build time, which made
// every build depend on that request succeeding — it failed the CI build twice
// with "Error while requesting resource", each time passing on a plain rerun.
// These are the same latin-subset woff2 files Google serves, committed so the
// build is hermetic. To add a weight, download the latin woff2 for it and add
// an entry below.

const ubuntu = localFont({
  src: [
    { path: "./fonts/ubuntu-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/ubuntu-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/ubuntu-700.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  variable: "--font-ubuntu",
});

// Used alongside Ubuntu in the settings designs: Inter for nav/labels, DM Sans for
// breadcrumbs, field labels and pill buttons.
const inter = localFont({
  src: [
    { path: "./fonts/inter-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/inter-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/inter-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/inter-700.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  variable: "--font-inter",
});

const dmSans = localFont({
  src: [
    { path: "./fonts/dm-sans-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/dm-sans-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/dm-sans-600.woff2", weight: "600", style: "normal" },
  ],
  display: "swap",
  variable: "--font-dm-sans",
});

// Distinct from classic Ubuntu above: the request cards call for Ubuntu Sans
// SemiBold (600), a weight classic Ubuntu doesn't ship.
const ubuntuSans = localFont({
  src: [
    { path: "./fonts/ubuntu-sans-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/ubuntu-sans-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/ubuntu-sans-700.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  variable: "--font-ubuntu-sans",
});

export const metadata: Metadata = {
  title: "Fetchit",
  description: "Everything you need delivered",
};

import { Toaster } from '@/components/ui/sonner';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { ThemeProvider } from 'next-themes';
import { QueryProvider } from '@/lib/providers';
import { DraftPurge } from '@/app/components/shared/draft-purge';

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${ubuntu.className} ${ubuntu.variable} ${ubuntuSans.variable} ${inter.variable} ${dmSans.variable}`}
      suppressHydrationWarning
    >
      <body className="antialiased">
        {/* Light is the default; the toggle in the navbar / top nav flips to
            dark and next-themes persists the choice. disableTransitionOnChange
            stops every transition on the page from firing at once mid-swap. */}
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <DraftPurge />
          <QueryProvider>
            <NuqsAdapter>{children}</NuqsAdapter>
          </QueryProvider>
          {/* Inside the provider so the toasts follow the active theme. */}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
