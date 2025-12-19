'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';

export default function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="fixed inset-x-0 top-0 z-50 pointer-events-none">
      {/* ================= DESKTOP ================= */}
      <div className="hidden md:block px-[102px] pt-[50px] pointer-events-auto">
        <div className="mx-auto max-w-screen-2xl rounded-full border border-[#666666] bg-[#FAF7FF]/95 backdrop-blur px-[51px] py-[25.5px]">
          <nav className="flex items-center justify-between">
            {/* Logo */}
            <Link href="/" className="flex items-center gap-2">
              <Image
                src="/F_logo.svg"
                alt="Fetchit logo"
                width={52}
                height={52}
              />
              <span className="text-[32px] font-medium text-black">
                Fetchit
              </span>
            </Link>

            {/* Links */}
            <div className="flex gap-[30px] text-[22px]">
              <Link href="#about">About</Link>
              <Link href="#how-it-works">How it works</Link>
              <Link href="#testimonials">Testimonials</Link>
              <Link href="#faqs">FAQs</Link>
            </div>

            {/* Auth */}
            <div className="flex items-center gap-8">
              <Link href="/login" className="text-[#6639CA] text-[22px]">
                Login
              </Link>
              <Link
                href="/signup"
                className="flex h-[55px] w-[137px] items-center justify-center rounded-full bg-[#6639CA] text-[22px] text-white"
              >
                Sign Up
              </Link>
            </div>
          </nav>
        </div>
      </div>

      {/* ================= MOBILE ================= */}
      <div className="md:hidden pointer-events-auto">
        <nav className="flex items-center justify-between px-4 py-4">
          <Link href="/" className="flex items-center gap-2">
            <Image src="/F_logo.svg" alt="Fetchit logo" width={24} height={24} />
            <span className="font-semibold text-white">Fetchit</span>
          </Link>

          <button
            onClick={() => setOpen(!open)}
            className="text-white"
            aria-label="Toggle menu"
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </nav>

        {open && (
          <div className="absolute left-0 top-full w-full bg-white shadow-lg">
            <div className="flex flex-col gap-4 px-4 py-6">
              <Link href="#about" onClick={() => setOpen(false)}>About</Link>
              <Link href="#how-it-works" onClick={() => setOpen(false)}>How it works</Link>
              <Link href="#testimonials" onClick={() => setOpen(false)}>Testimonials</Link>
              <Link href="#faqs" onClick={() => setOpen(false)}>FAQs</Link>

              <div className="pt-4 flex flex-col gap-3">
                <Link href="/login" className="text-[#6639CA]">Login</Link>
                <Link
                  href="/signup"
                  className="rounded-full bg-[#6639CA] py-2 text-center text-white"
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
