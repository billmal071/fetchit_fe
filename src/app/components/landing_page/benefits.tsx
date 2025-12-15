'use client';

import Image from 'next/image';
import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import BenefitCard from './benefit_card';

gsap.registerPlugin(ScrollTrigger);

export default function Benefits() {
  const sectionRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const cardsRef = useRef<HTMLDivElement>(null);

  const benefits = [
    {
      title: 'Verified & Trusted Providers',
      description:
        'All personal shoppers and handymen are vetted to ensure professionalism and safety.',
      icon: (
        <Image
          src="/Frame1.svg"
          alt="Shield Icon"
          width={120}
          height={120}
          className="object-contain"
        />
      ),
      iconBg: 'purple' as const,
    },
    {
      title: 'Transparent Pricing',
      description: 'Know the cost upfront before booking. No hidden fees, no surprises.',
      icon: (
        <Image
          src="/Frame.svg"
          alt="Dollar Icon"
          width={120}
          height={120}
          className="object-contain"
        />
      ),
      iconBg: 'white' as const,
    },
    {
      title: 'Fast Support Team',
      description: 'Enjoy quick assistance anytime you need help with a request or booking.',
      icon: (
        <Image
          src="/Vector.svg"
          alt="Support Icon"
          width={120}
          height={120}
          className="object-contain"
        />
      ),
      iconBg: 'purple' as const,
    },
  ];

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Title animation
      gsap.fromTo(
        titleRef.current,
        { opacity: 0, y: -20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.8,
          ease: 'expo.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 85%',
            toggleActions: 'play none none none',
          },
        }
      );

      // Cards stagger animation
      const cards = cardsRef.current?.children;
      if (cards) {
        gsap.fromTo(
          cards,
          { opacity: 0, y: 40, scale: 0.95 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.6,
            stagger: 0.15,
            ease: 'expo.out',
            scrollTrigger: {
              trigger: cardsRef.current,
              start: 'top 85%',
              toggleActions: 'play none none none',
            },
          }
        );
      }
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="mt-30 h-[1044px] w-full bg-[url('/mobile_bg.png')] bg-contain bg-center px-4 py-16 pt-15 lg:h-[650px] lg:bg-[url('/desktop_bg.png')]"
    >
      {/* Title */}
      <h2
        ref={titleRef}
        className="mb-10 text-center text-[17.92px] font-medium text-black md:text-[32px] opacity-0"
      >
        Exclusive Benefits of Using Fetchit
      </h2>

      {/* Cards Layout */}
      <div
        ref={cardsRef}
        className="mx-auto flex max-w-screen-2xl flex-col items-center justify-center gap-[12.6px] md:flex-row lg:gap-[18px]"
      >
        {benefits.map((item, index) => (
          <BenefitCard
            key={index}
            title={item.title}
            description={item.description}
            icon={item.icon}
            iconBg={item.iconBg}
          />
        ))}
      </div>
    </section>
  );
}
