'use client';

import type React from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Image from 'next/image';
import { Logo } from '../shared/logo';

gsap.registerPlugin(ScrollTrigger);

export default function Footer() {
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const footerRef = useRef<HTMLElement>(null);
  const brandRef = useRef<HTMLDivElement>(null);
  const newsletterRef = useRef<HTMLDivElement>(null);
  const socialsRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const successRef = useRef<HTMLDivElement>(null);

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

      // Newsletter fades in
      gsap.fromTo(
        newsletterRef.current,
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

  const handleButtonHover = (isEnter: boolean) => {
    if (!buttonRef.current || isSubscribed) return;
    gsap.to(buttonRef.current, {
      scale: isEnter ? 1.05 : 1,
      duration: 0.2,
      ease: 'power2.out',
    });
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubscribed) return;

    setIsSubmitting(true);
    if (buttonRef.current) {
      gsap.to(buttonRef.current, {
        scale: 0.95,
        duration: 0.1,
        yoyo: true,
        repeat: 1,
      });
    }

    setTimeout(() => {
      setEmail('');
      setIsSubmitting(false);
      setIsSubscribed(true);

      // Success animation
      if (successRef.current) {
        gsap.fromTo(
          successRef.current,
          { scale: 0, opacity: 0 },
          {
            scale: 1,
            opacity: 1,
            duration: 0.5,
            ease: 'back.out(1.7)',
          }
        );
      }

      // Reset after 3 seconds
      setTimeout(() => {
        setIsSubscribed(false);
      }, 3000);
    }, 600);
  };

  return (
    <footer ref={footerRef} className="w-full bg-accent-yellow py-8 text-accent-yellow-foreground md:py-12 lg:py-16">
      {/* Three tiers. It used to jump straight from a cramped phone layout to the
          full desktop one at md, where a 543px newsletter + 100px social chips +
          103px gaps overflow a 768px viewport. The desktop scale now starts at lg
          and the footer stays stacked below it.
          Phone type was also 5–9px, and the 26px chips had p-3 padding that left
          roughly 2px for the icon — so only the chip was visible. */}
      <div className="mx-auto flex max-w-screen-2xl flex-col items-start gap-8 px-6 md:gap-10 md:px-10 lg:flex-row lg:items-center lg:justify-center lg:gap-[103px] lg:px-[83px]">
        <div ref={brandRef} className="flex flex-col gap-2 opacity-0 lg:gap-[25px]">
          <div className="flex items-center gap-2">
            {/* Inherits the footer's fixed dark ink, so the mark stays dark on
                the yellow in both themes rather than following the text ramp. */}
            <Logo className="h-8 w-8 md:h-10 md:w-10 lg:h-[54px] lg:w-[54px]" />
            <span className="text-accent-yellow-foreground text-xl font-medium md:text-2xl lg:text-[32px]">
              Fetchit
            </span>
          </div>
          <p className="font-regular text-accent-yellow-foreground text-sm md:text-base lg:text-[25px]">
            Everything You Need. Delivered.
          </p>
        </div>

        <div
          ref={newsletterRef}
          className="flex w-full flex-col gap-3 opacity-0 lg:w-[543px] lg:gap-[30px]"
        >
          <h3 className="text-accent-yellow-foreground text-base font-medium md:text-lg lg:text-[20px]">
            Join Our Newsletter
          </h3>
          <form onSubmit={handleSubscribe} className="relative flex gap-2 sm:gap-[15px]">
            <input
              type="email"
              placeholder="Enter your mail"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={isSubscribed}
              className="text-accent-yellow-foreground bg-accent-yellow-soft/80 h-12 min-w-0 flex-1 rounded-full border-2 border-black/25 px-4 py-2 text-sm placeholder-black/45 focus:ring-2 focus:ring-black focus:ring-offset-2 focus:ring-offset-yellow-400 focus:outline-none disabled:opacity-50 md:h-14 md:text-base lg:h-20 lg:w-[350px] lg:flex-none lg:text-lg"
            />
            {isSubscribed ? (
              <div
                ref={successRef}
                className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-green-600 px-5 text-white md:h-14 lg:h-20 lg:w-[170px]"
              >
                <Check className="h-5 w-5 lg:h-6 lg:w-6" />
                <span className="text-sm md:text-base lg:text-[25px]">Done!</span>
              </div>
            ) : (
              <Button
                ref={buttonRef}
                type="submit"
                disabled={isSubmitting}
                onMouseEnter={() => handleButtonHover(true)}
                onMouseLeave={() => handleButtonHover(false)}
                className="h-12 shrink-0 cursor-pointer !rounded-full !bg-black px-5 text-sm font-normal text-white transition-colors hover:!bg-gray-800 md:h-14 md:text-base lg:h-20 lg:w-[170px] lg:text-[25px]"
              >
                {isSubmitting ? 'Sending...' : 'Subscribe'}
              </Button>
            )}
          </form>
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
            className="text-accent-yellow-foreground flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-white opacity-0 hover:bg-gray-100 md:h-14 md:w-14 lg:h-[100px] lg:w-[100px] lg:rounded-2xl"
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
            className="text-accent-yellow-foreground flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-white opacity-0 hover:bg-gray-100 md:h-14 md:w-14 lg:h-[100px] lg:w-[100px] lg:rounded-2xl"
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
            className="text-accent-yellow-foreground flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-white opacity-0 hover:bg-gray-100 md:h-14 md:w-14 lg:h-[100px] lg:w-[100px] lg:rounded-2xl"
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

