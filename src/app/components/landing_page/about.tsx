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
      className="mx-auto mb-8 w-full max-w-screen-2xl px-6 md:mb-14 md:px-10 xl:px-16"
      id="about"
    >
      {/* Top Caption */}
      <p
        ref={captionRef}
        className="mb-8 text-center text-sm font-medium opacity-0 md:text-xl xl:text-2xl"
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
            className="mb-5 text-[26px] font-medium leading-tight opacity-0 sm:text-3xl lg:text-[36px] xl:text-[42px]"
          >
            We are Fetchit
          </h2>

          <p
            ref={paragraphRef}
            className="text-body mb-6 text-xs font-light leading-relaxed opacity-0 sm:text-base xl:text-lg"
          >
            Fetchit is a lifestyle service platform built to simplify everyday living. We connect
            people to personal shoppers who help them buy essentials, and trusted handymen who
            assist with home repairs and services. Our goal is to make daily tasks easier, faster,
            and more reliable using technology and well-trained service providers.
          </p>

          <a
            ref={linkRef}
            href="#how-it-works"
            className="inline-block text-[18px] font-normal text-brand underline underline-offset-4 opacity-0"
          >
            Learn More →
          </a>
        </div>

        <div className="relative flex w-full justify-center lg:min-h-[465px]">
          <div
            ref={frontImageRef}
            className="relative -bottom-16 left-10 z-20 h-[170px] w-[170px] overflow-hidden rounded-xl opacity-0 shadow-md lg:-bottom-24 lg:left-20 lg:h-[240px] lg:w-[240px]"
          >
            <Image
              src="/Frame 9.png"
              alt="Items"
              fill
              sizes="(min-width: 1024px) 240px, 170px"
              className="object-cover"
            />
          </div>
          <div
            ref={backImageRef}
            className="absolute h-[170px] w-[170px] overflow-hidden rounded-xl opacity-0 shadow-md lg:h-[240px] lg:w-[240px]"
          >
            <Image
              src="/Rectangle 8.png"
              alt="Driver"
              fill
              sizes="(min-width: 1024px) 240px, 170px"
              className="object-cover"
              priority
            />
          </div>
        </div>
      </div>
    </section>
  );
}
