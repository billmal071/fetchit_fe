'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';

interface FeatureCardProps {
  tagLine: string;
  image: string;
  title: string;
  description: string;
  buttonText: string;
  href: string;
  position?: number;
}

const HiwCard = ({
  tagLine,
  image,
  title,
  description,
  buttonText,
  href,
  position,
}: FeatureCardProps) => {
  const [isRevealed, setIsRevealed] = useState(false);

  const handleInteraction = () => {
    setIsRevealed(true);
  };

  const handleMouseLeave = () => {
    setIsRevealed(false);
  };

  return (
    <section
      className={`border-hairline bg-brand/10 relative mx-auto h-[323px] w-full overflow-hidden rounded-3xl lg:h-auto lg:min-h-[450px]`}
      onMouseEnter={handleInteraction}
      onMouseLeave={handleMouseLeave}
      onFocus={handleInteraction}
      onBlur={handleMouseLeave}
      onTouchStart={handleInteraction}
    >
      {/* Full-size image overlay - visible by default */}
      <div
        className={`absolute inset-0 z-10 transition-all duration-500 ease-out ${
          isRevealed ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        <Image
          src={image}
          alt={title}
          fill
          sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
          className="object-cover rounded-3xl"
        />
        {/* Gradient overlay for better text visibility */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent rounded-3xl" />
        {/* Title overlay on image */}
        <div className="absolute bottom-6 left-4 right-4">
          <h3 className="text-white text-base sm:text-lg font-bold drop-shadow-lg">
            {title}
          </h3>
          <p className="text-white/80 text-[11px] sm:text-xs mt-1">
            Tap to learn more
          </p>
        </div>
      </div>

      {/* Original content - revealed on hover/touch */}
      <div
        className={`transition-all duration-500 ease-out ${
          isRevealed ? 'opacity-100' : 'opacity-0'
        } ${position === 2 ? 'pb-[26px]' : 'pt-[26px]'}`}
      >
        <h3
          className={`border-body text-body mb-4 ml-2 w-fit rounded-full border-2 px-3 py-1.5 text-[11px] leading-[120%] font-normal sm:px-4 sm:py-2 sm:text-sm md:mb-8 md:ml-4 ${
            position === 2 && 'bg-surface absolute top-3 z-20 rounded-full sm:top-5'
          }`}
        >
          {tagLine}
        </h3>
        <div
          className={`relative flex flex-col justify-between gap-4 sm:gap-6 ${
            position === 2 ? 'flex-col-reverse' : 'flex-col'
          }`}
        >
          <h1 className="text-strong max-w-[85%] px-3 text-base leading-[140%] font-bold sm:max-w-[65%] sm:text-lg">
            {title}
          </h1>
          <p
            className={`text-body px-3 text-[11px] leading-[156%] font-normal sm:text-sm ${
              position === 2 && 'order-first'
            }`}
          >
            {description}
          </p>
          <Image
            height={300}
            width={400}
            src={image}
            alt={title}
            className="relative aspect-video w-full object-cover"
          />
        </div>
        <Link
          href={href}
          className="bg-brand hover:bg-brand-hover absolute bottom-3 !right-[30px] z-20 rounded-full px-3 py-1.5 text-[11.55px] leading-[140%] font-semibold text-white transition-colors sm:right-4 sm:bottom-4 sm:px-4 sm:py-2 sm:text-base lg:bottom-6 lg:font-medium">
          {buttonText}
        </Link>
      </div>
    </section>
  );
};

export default HiwCard;
