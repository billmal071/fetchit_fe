'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { ThemeToggle } from './shared/theme-toggle';

const NAV_LINKS = [
  { href: '#about', label: 'About' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#testimonials', label: 'Testimonials' },
  { href: '#faqs', label: 'FAQs' },
];

/**
 * The floating pill only appears from `lg`. Below that — phones *and* tablets —
 * the bar collapses to logo + theme toggle + menu button, because the pill's
 * logo, four links, login and sign-up together overflow a tablet viewport.
 *
 * The header is fixed, so `PageWrapper` reserves matching top space on <main>.
 */
export default function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      {/* ================= DESKTOP (lg and up) ================= */}
      <div className="hidden px-8 pt-8 lg:block lg:px-[102px] lg:pt-[50px]">
        <div className="bg-brand-tint/95 border-hairline mx-auto max-w-screen-2xl rounded-full border px-8 py-4 backdrop-blur lg:px-[51px] lg:py-[25.5px]">
          <nav className="flex items-center justify-between gap-6">
            <Link href="/" className="flex shrink-0 items-center gap-2">
              <Image
                src="/F_logo.svg"
                alt="Fetchit logo"
                width={48}
                height={48}
                className="lg:h-[51.84px] lg:w-[51.84px]"
              />
              <span className="text-strong text-xl font-medium lg:text-[32px]">Fetchit</span>
            </Link>

            <div className="text-strong flex gap-6 text-base lg:gap-[30px] lg:text-[22px]">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="hover:text-brand whitespace-nowrap transition-colors"
                >
                  {link.label}
                </Link>
              ))}
            </div>

            <div className="flex shrink-0 items-center gap-4 lg:gap-6">
              <ThemeToggle />
              <Link href="/login" className="text-brand text-base lg:text-[22px]">
                Login
              </Link>
              <Link
                href="/register"
                className="bg-brand hover:bg-brand-hover flex items-center justify-center rounded-full px-5 py-2 text-base text-white transition-colors lg:h-[55px] lg:w-[137px] lg:text-[22px]"
              >
                Sign Up
              </Link>
            </div>
          </nav>
        </div>
      </div>

      {/* ================= MOBILE + TABLET (below lg) ================= */}
      <div className="bg-brand-tint border-hairline border-b lg:hidden">
        <nav className="mx-auto flex h-16 max-w-screen-2xl items-center justify-between px-4 sm:h-20 sm:px-8">
          <Link href="/" className="flex items-center gap-2">
            <Image
              src="/F_logo.svg"
              alt="Fetchit logo"
              width={36}
              height={36}
              className="h-7 w-7 sm:h-9 sm:w-9"
            />
            <span className="text-strong text-lg font-semibold sm:text-2xl">Fetchit</span>
          </Link>

          <div className="flex items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <button
              onClick={() => setOpen(!open)}
              className="text-strong flex h-9 w-9 items-center justify-center sm:h-11 sm:w-11"
              aria-label="Toggle menu"
              aria-expanded={open}
            >
              {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </nav>

        {open && (
          <div className="border-hairline border-t">
            <div className="text-strong mx-auto flex max-w-screen-2xl flex-col gap-4 px-4 py-6 text-base sm:gap-5 sm:px-8 sm:text-lg">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="hover:text-brand transition-colors"
                >
                  {link.label}
                </Link>
              ))}

              <div className="border-hairline mt-2 flex flex-col gap-3 border-t pt-5 sm:flex-row sm:items-center sm:gap-4">
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="text-brand sm:flex-1 sm:text-center"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  onClick={() => setOpen(false)}
                  className="bg-brand hover:bg-brand-hover rounded-full py-2.5 text-center text-white transition-colors sm:flex-1 sm:px-8"
                >
                  Sign Up
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
