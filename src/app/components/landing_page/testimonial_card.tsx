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
      scale: 1.02,
      boxShadow: '0 20px 40px rgba(102, 57, 202, 0.3)',
      duration: 0.3,
      ease: 'power2.out',
    });
  };

  const handleMouseLeave = () => {
    if (!cardRef.current) return;
    gsap.to(cardRef.current, {
      scale: 1,
      boxShadow: '0 0 0 rgba(102, 57, 202, 0)',
      duration: 0.3,
      ease: 'power2.out',
    });
  };

  return (
    <div
      ref={cardRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`flex h-full flex-col gap-3 rounded-2xl bg-[#6639CA]/55 p-4 md:p-5 overflow-hidden backdrop-blur-sm ${className}`}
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
