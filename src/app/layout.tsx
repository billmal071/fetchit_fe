import type { Metadata } from "next";
import { Ubuntu, Ubuntu_Sans, Inter, DM_Sans } from "next/font/google"; // <-- use Ubuntu instead of Geist
import "./globals.css";

const ubuntu = Ubuntu({
  subsets: ["latin"],
  weight: ["400", "500", "700"], // Regular, Medium, Bold
  variable: "--font-ubuntu",      // optional CSS variable
});

// Used alongside Ubuntu in the settings designs: Inter for nav/labels, DM Sans for
// breadcrumbs, field labels and pill buttons.
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-dm-sans",
});

// Distinct from classic Ubuntu above: the request cards call for Ubuntu Sans
// SemiBold (600), a weight classic Ubuntu doesn't ship.
const ubuntuSans = Ubuntu_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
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
