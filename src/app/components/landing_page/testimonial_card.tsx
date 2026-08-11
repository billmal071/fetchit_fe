'use client';

import Image from 'next/image';
import { useRef } from 'react';
import { gsap } from 'gsap';

interface TestimonialCardProps {
  name: string;
  text: string;
  image: string;
  bio: string;
  gridArea: string;
  className?: string;
}

export function TestimonialCard({
  name,
  text,
  image,
  bio,
  gridArea,
  className = '',
}: TestimonialCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  const handleMouseEnter = () => {
    if (!cardRef.current) return;
    gsap.to(cardRef.current, {
      y: -4,
      boxShadow: '0 12px 24px rgba(102, 57, 202, 0.25)',
      duration: 0.4,
      ease: 'expo.out',
    });
  };

  const handleMouseLeave = () => {
    if (!cardRef.current) return;
    gsap.to(cardRef.current, {
      y: 0,
      boxShadow: '0 0 0 rgba(102, 57, 202, 0)',
      duration: 0.4,
      ease: 'expo.out',
    });
  };

  return (
    <div
      ref={cardRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      // Purple in both themes. Raised from 55% to 90% opacity so the white text
      // on top actually reads — at 55% over the light tile background it was
      // washing out into near-lavender.
      className={`bg-brand/90 flex h-full flex-col gap-3 overflow-hidden rounded-2xl p-4 backdrop-blur-sm md:p-5 ${className}`}
      style={{ gridArea }}
    >
      <div className="flex flex-shrink-0 justify-start gap-2">
        <div className="relative h-10 w-10 flex-shrink-0 overflow-hidden rounded-full md:h-12 md:w-12">
          <Image src={image} alt={name} fill className="object-cover" sizes="48px" />
        </div>
        <div className="min-w-0 flex flex-col justify-center">
          <h3 className="text-sm font-medium text-white md:text-base truncate">{name}</h3>
          <p className="font-normal text-[10px] text-[#EDEDED] truncate">{bio}</p>
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto">
        <p className="leading-[160%] text-[#F5F5F5] font-normal text-[12px] md:text-[13px]">
          {text}
        </p>
      </div>
    </div>
  );
}
