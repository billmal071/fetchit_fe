"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Menu, X } from "lucide-react";

export default function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 w-full bg-white">
      {/* ===== DESKTOP NAV ===== */}
      <div className="hidden md:block py-4">
        <div className="mx-auto max-w-7xl rounded-full bg-[#FAF7FF] px-6 py-3">
          <nav className="flex items-center justify-between">
            {/* Logo */}
            <Link href="/" className="flex items-center gap-2">
              <Image
                src="/logo-icon.png"
                alt="Fetchit logo"
                width={26}
                height={26}
              />
              <span className="font-semibold text-black">Fetchit</span>
            </Link>

            {/* Links */}
            <div className="flex items-center gap-8">
              <Link href="/about">About</Link>
              <Link href="/how-it-works">How it works</Link>
              <Link href="/testimonials">Testimonials</Link>
              <Link href="/faqs">FAQs</Link>
            </div>

            {/* Auth */}
            <div className="flex items-center gap-6">
              <Link href="/login" className="text-purple-600">
                Login
              </Link>
              <Link
                href="/signup"
                className="rounded-full bg-purple-600 px-5 py-2 text-sm text-white"
              >
                Sign Up
              </Link>
            </div>
          </nav>
        </div>
      </div>

      {/* ===== MOBILE NAV ===== */}
      <div className="md:hidden border-b">
        <nav className="flex items-center justify-between px-4 py-3">
          {/* Logo (LEFT) */}
          <Link href="/" className="flex items-center gap-2">
            <Image
              src="/logo-icon.png"
              alt="Fetchit logo"
              width={24}
              height={24}
            />
            <span className="font-semibold">Fetchit</span>
          </Link>

          {/* Hamburger (RIGHT) */}
          <button
            onClick={() => setOpen(!open)}
            aria-label="Toggle menu"
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </nav>

        {/* Mobile Menu */}
        {open && (
          <div className="px-4 py-4 bg-white">
            <div className="flex flex-col gap-4">
              <Link href="/about" onClick={() => setOpen(false)}>About</Link>
              <Link href="/how-it-works" onClick={() => setOpen(false)}>How it works</Link>
              <Link href="/testimonials" onClick={() => setOpen(false)}>Testimonials</Link>
              <Link href="/faqs" onClick={() => setOpen(false)}>FAQs</Link>

              <div className="pt-4 flex flex-col gap-3">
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
