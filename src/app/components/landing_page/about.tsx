'use client';

import Image from 'next/image';
import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { mouseTextEffect } from '@/lib/utils';

gsap.registerPlugin(ScrollTrigger);

export default function About() {
  const sectionRef = useRef<HTMLElement>(null);
  const captionRef = useRef<HTMLParagraphElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const paragraphRef = useRef<HTMLParagraphElement>(null);
  const linkRef = useRef<HTMLAnchorElement>(null);
  const backImageRef = useRef<HTMLDivElement>(null);
  const frontImageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Caption animation
      gsap.fromTo(
        captionRef.current,
        { opacity: 0, y: -15 },
        {
          opacity: 1,
          y: 0,
          duration: 1.2,
          ease: 'expo.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 85%',
            toggleActions: 'play none none none',
          },
        }
      );

      // Left content staggered animation
      const leftContent = [headingRef.current, paragraphRef.current, linkRef.current];
      gsap.fromTo(
        leftContent,
        { opacity: 0, x: -25 },
        {
          opacity: 1,
          x: 0,
          duration: 1,
          stagger: 0.15,
          ease: 'expo.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 80%',
            toggleActions: 'play none none none',
          },
        }
      );

      // Back image animation
      gsap.fromTo(
        backImageRef.current,
        { opacity: 0, scale: 0.95, y: 20 },
        {
          opacity: 1,
          scale: 1,
          y: 0,
          duration: 0.7,
          ease: 'expo.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 80%',
            toggleActions: 'play none none none',
          },
        }
      );

      // Front image animation (delayed) - simple fade only
      gsap.fromTo(
        frontImageRef.current,
        { opacity: 0 },
        {
          opacity: 1,
          duration: 0.6,
          delay: 0.25,
          ease: 'power1.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 80%',
            toggleActions: 'play none none none',
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="mx-auto mb-[25px] w-full max-w-screen-2xl px-6 md:mb-[74px] md:px-12 lg:px-20"
      id="about"
    >
      {/* Top Caption */}
      <p
        ref={captionRef}
        className="mb-10 text-center text-sm font-medium opacity-0 md:text-[32px]"
      >
        Committed to simplifying <span className="text-brand">everyday life.</span>
      </p>

      <div className="grid grid-cols-1 items-center gap-12 md:grid-cols-2">
        <div className="lg:max-w-[700px]">
          {/* text-4xl at sm rather than text-5xl: at 48px "We are Fetchit" no
              longer fit the half-width tablet column and wrapped to two lines,
              which the scramble effect then fought with on hover. Leading steps
              with the size so the lines never collide if it does wrap. */}
          <h2
            onMouseEnter={(e) => mouseTextEffect(e, { speed: 20 })}
            data-value="We are Fetchit"
            ref={headingRef}
            className="mb-5 text-[26px] leading-[34px] font-medium opacity-0 sm:text-4xl sm:leading-[46px] lg:text-[52px] lg:leading-20"
          >
            We are Fetchit
          </h2>

          <p
            ref={paragraphRef}
            className="text-body mb-[25px] text-[11px] leading-[17.5px] font-light opacity-0 sm:text-[20px] sm:leading-[32px] lg:mb-5 lg:leading-[35px]"
          >
            Fetchit is a lifestyle service platform built to simplify everyday living. We connect
            people to personal shoppers who help them buy essentials, and trusted handymen who
            assist with home repairs and services. Our goal is to make daily tasks easier, faster,
            and more reliable using technology and well-trained service providers.
          </p>

          <a
            ref={linkRef}
            href="#"
            className="inline-block text-[18px] font-normal text-brand underline underline-offset-4 opacity-0"
          >
            Learn More →
          </a>
        </div>

        <div className="relative flex w-full justify-center lg:min-h-[465px]">
          <div
            ref={frontImageRef}
            className="relative -bottom-20 left-15 z-20 h-[202.5px] w-[202.5px] overflow-hidden rounded-xl opacity-0 shadow-md lg:-bottom-35 lg:left-30 lg:h-[337.5px] lg:w-[337.5px]"
          >
            <Image src="/Frame 9.png" alt="Items" fill className="object-cover" />
          </div>
          <div
            ref={backImageRef}
            className="absolute h-[202.5px] w-[202.5px] overflow-hidden rounded-xl opacity-0 shadow-md lg:h-[337.5px] lg:w-[337.5px]"
          >
            <Image src="/Rectangle 8.png" alt="Driver" fill className="object-cover" priority />
          </div>
        </div>
      </div>
    </section>
  );
}
