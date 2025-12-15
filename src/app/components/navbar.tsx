'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';

export default function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 w-full md:bg-transparent">
      {/* ===== DESKTOP NAV ===== */}
      <div className="hidden pt-[25.5px]  md:block md:px-[102px] md:pt-[50px]">
        <div className="mx-auto w-full max-w-screen-2xl rounded-full bg-[#FAF7FF] px-6 py-3 md:px-[51px] md:py-[25.5px] border border-[#666666]">
          <nav className="flex items-center justify-between">
            {/* Logo */}
            <Link href="/" className="flex items-center gap-2">
             
                <Image
                  src="/F_logo.svg"
                  alt="Fetchit logo"
                  width={100}
                  height={100}
                  className="h-[14.06px] w-[14.06px] md:h-[51.84px] md:w-[51.84px]"
                />

                <span className="text-[9.38px] font-medium text-black md:text-[32px]">Fetchit</span>
             
            </Link>

            {/* Links */}
            <div className="flex items-center gap-8 md:gap-[30px] md:text-[22px] md:font-normal">
              <Link href="#about">About</Link>
              <Link href="#how-it-works">How it works</Link>
              <Link href="#testimonials">Testimonials</Link>
              <Link href="#faqs">FAQs</Link>
            </div>

            {/* Auth */}
            <div className="flex items-center gap-6 md:gap-8">
              <Link href="/login" className="text-[#6639CA]   md:text-[22px] md:font-normal">
                Login
              </Link>
              <Link
                href="/signup"
                className="rounded-full bg-[#6639CA] px-5 py-2 text-sm text-white md:h-[55px] md:w-[137px] md:text-[22px] md:font-normal items-center flex justify-center"
              >
                Sign Up
              </Link>
            </div>
          </nav>
        </div>
      </div>

      {/* ===== MOBILE NAV ===== */}
      <div className="border-b md:hidden">
        <nav className="flex items-center justify-between px-4 py-3">
          {/* Logo (LEFT) */}
          <Link href="/" className="flex items-center gap-2">
            <Image src="/F_logo.svg" alt="Fetchit logo" width={24} height={24} />
            <span className="font-semibold">Fetchit</span>
          </Link>

          {/* Hamburger (RIGHT) */}
          <button onClick={() => setOpen(!open)} aria-label="Toggle menu">
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </nav>

        {/* Mobile Menu */}
        {open && (
          <div className="bg-white px-4 py-4">
            <div className="flex flex-col gap-4">
              <Link href="/about" onClick={() => setOpen(false)}>
                About
              </Link>
              <Link href="/how-it-works" onClick={() => setOpen(false)}>
                How it works
              </Link>
              <Link href="/testimonials" onClick={() => setOpen(false)}>
                Testimonials
              </Link>
              <Link href="/faqs" onClick={() => setOpen(false)}>
                FAQs
              </Link>

              <div className="flex flex-col gap-3 pt-4">
                <Link href="/login" className="text-purple-600">
                  Login
                </Link>
                <Link
                  href="/signup"
                  className="rounded-full bg-purple-600 py-2 text-center text-white"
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
