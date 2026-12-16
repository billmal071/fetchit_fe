'use client';

import type React from 'react';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Image from 'next/image';
import { SITE_LINKS } from '@/lib/site';
import { Logo } from '../shared/logo';

gsap.registerPlugin(ScrollTrigger);

export default function Footer() {
  const footerRef = useRef<HTMLElement>(null);
  const brandRef = useRef<HTMLDivElement>(null);
  const linksRef = useRef<HTMLDivElement>(null);
  const socialsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Brand section slides in from left
      gsap.fromTo(
        brandRef.current,
        { opacity: 0, x: -30 },
        {
          opacity: 1,
          x: 0,
          duration: 0.7,
          ease: 'expo.out',
          scrollTrigger: {
            trigger: footerRef.current,
            start: 'top 90%',
            toggleActions: 'play none none none',
          },
        }
      );

      // Links fade in
      gsap.fromTo(
        linksRef.current,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.7,
          delay: 0.1,
          ease: 'expo.out',
          scrollTrigger: {
            trigger: footerRef.current,
            start: 'top 90%',
            toggleActions: 'play none none none',
          },
        }
      );

      // Social icons stagger in from right with bounce
      const socialLinks = socialsRef.current?.children;
      if (socialLinks) {
        gsap.fromTo(
          socialLinks,
          { opacity: 0, y: -20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.6,
            stagger: 0.15,
            delay: 0.2,
            ease: 'bounce.out',
            scrollTrigger: {
              trigger: footerRef.current,
              start: 'top 90%',
              toggleActions: 'play none none none',
            },
          }
        );
      }
    }, footerRef);

    return () => ctx.revert();
  }, []);

  const handleSocialHover = (e: React.MouseEvent<HTMLAnchorElement>, isEnter: boolean) => {
    gsap.to(e.currentTarget, {
      y: isEnter ? -5 : 0,
      scale: isEnter ? 1.1 : 1,
      duration: 0.3,
      ease: 'back.out(1.7)',
    });
  };

  return (
    <footer ref={footerRef} className="w-full bg-accent-yellow py-8 text-accent-yellow-foreground md:py-12 lg:py-16">
      {/* Three tiers. It used to jump straight from a cramped phone layout to the
          full desktop one at md, where a 543px newsletter + 100px social chips +
          103px gaps overflow a 768px viewport. The desktop scale now starts at lg
          and the footer stays stacked below it.
          Phone type was also 5–9px, and the 26px chips had p-3 padding that left
          roughly 2px for the icon — so only the chip was visible. */}
      <div className="mx-auto flex max-w-screen-2xl flex-col items-start gap-8 px-6 md:gap-10 md:px-10 lg:flex-row lg:items-center lg:justify-center lg:gap-16 xl:gap-24 xl:px-16">
        <div ref={brandRef} className="flex flex-col gap-2 opacity-0 lg:gap-4">
          <div className="flex items-center gap-2">
            {/* Inherits the footer's fixed dark ink, so the mark stays dark on
                the yellow in both themes rather than following the text ramp. */}
            <Logo className="h-8 w-8 md:h-9 md:w-9 xl:h-10 xl:w-10" />
            <span className="text-accent-yellow-foreground text-xl font-medium md:text-2xl">
              Fetchit
            </span>
          </div>
          <p className="font-regular text-accent-yellow-foreground text-sm md:text-base">
            Everything You Need. Delivered.
          </p>
        </div>

        <div
          ref={linksRef}
          className="flex w-full flex-col gap-3 opacity-0 lg:w-[420px] lg:gap-5"
        >
          <h3 className="text-accent-yellow-foreground text-base font-medium md:text-lg">
            New to Fetchit?
          </h3>
          <Link
            href="/register"
            className="flex h-12 w-fit items-center justify-center rounded-full bg-black px-6 text-sm text-white transition-colors hover:bg-gray-800 md:text-base"
          >
            Create an account
          </Link>
          <nav
            aria-label="Footer"
            className="text-accent-yellow-foreground flex flex-wrap gap-x-5 gap-y-2 text-sm underline underline-offset-4"
          >
            <Link href={SITE_LINKS.terms}>Terms</Link>
            <Link href={SITE_LINKS.privacy}>Privacy</Link>
            <Link href={SITE_LINKS.help}>Help</Link>
          </nav>
        </div>

        {/* A row on phones, back to the design's vertical stack from md. */}
        <div
          ref={socialsRef}
          className="flex flex-row gap-3 self-start md:gap-4 lg:flex-col lg:justify-end lg:gap-5 lg:self-auto"
        >
          <a
            href="https://twitter.com"
            target="_blank"
            rel="noopener noreferrer"
            onMouseEnter={(e) => handleSocialHover(e, true)}
            onMouseLeave={(e) => handleSocialHover(e, false)}
            className="text-accent-yellow-foreground flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-white opacity-0 hover:bg-gray-100 md:h-12 md:w-12 xl:h-14 xl:w-14 xl:rounded-xl"
            aria-label="X (Twitter)"
          >
            <Image
              src="/socials.svg"
              alt=""
              width={100}
              height={100}
              className="h-6 w-6 md:h-7 md:w-7 lg:h-10 lg:w-10"
            />
          </a>
          <a
            href="https://whatsapp.com"
            target="_blank"
            rel="noopener noreferrer"
            onMouseEnter={(e) => handleSocialHover(e, true)}
            onMouseLeave={(e) => handleSocialHover(e, false)}
            className="text-accent-yellow-foreground flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-white opacity-0 hover:bg-gray-100 md:h-12 md:w-12 xl:h-14 xl:w-14 xl:rounded-xl"
            aria-label="WhatsApp"
          >
            <Image
              src="/socials1.svg"
              alt=""
              width={100}
              height={100}
              className="h-6 w-6 md:h-7 md:w-7 lg:h-10 lg:w-10"
            />
          </a>
          <a
            href="https://instagram.com"
            target="_blank"
            rel="noopener noreferrer"
            onMouseEnter={(e) => handleSocialHover(e, true)}
            onMouseLeave={(e) => handleSocialHover(e, false)}
            className="text-accent-yellow-foreground flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-white opacity-0 hover:bg-gray-100 md:h-12 md:w-12 xl:h-14 xl:w-14 xl:rounded-xl"
            aria-label="Instagram"
          >
            <Image
              src="/socials2.svg"
              alt=""
              width={100}
              height={100}
              className="h-6 w-6 md:h-7 md:w-7 lg:h-10 lg:w-10"
            />
          </a>
        </div>
      </div>
    </footer>
  );
}

