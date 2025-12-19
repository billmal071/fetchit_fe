'use client';

import React, { useState } from 'react';
import Image from 'next/image';

interface FeatureCardProps {
  tagLine: string;
  image: string;
  title: string;
  description: string;
  buttonText: string;
  position?: number;
}

const HiwCard = ({
  tagLine,
  image,
  title,
  description,
  buttonText,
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
      className={`border-[#D4D4D4] bg-[#6639CA]/10 relative mx-auto rounded-3xl lg:min-h-[450px] h-[323px] lg:h-auto w-full overflow-hidden cursor-pointer`}
      onMouseEnter={handleInteraction}
      onMouseLeave={handleMouseLeave}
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
          className="object-cover rounded-3xl"
        />
        {/* Gradient overlay for better text visibility */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent rounded-3xl" />
        {/* Title overlay on image */}
        <div className="absolute bottom-6 left-4 right-4">
          <h3 className="text-white text-[17.32px] sm:text-[24px] font-bold drop-shadow-lg">
            {title}
          </h3>
          <p className="text-white/80 text-[10.82px] sm:text-[14px] mt-1">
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
          className={`mb-4 ml-2 w-fit rounded-full border-2 border-[#525252] px-3 py-2 text-[11.55px] font-normal leading-[120%] text-[#525252] sm:px-4 sm:py-2.5 sm:text-[16px] md:mb-11 md:ml-4 ${
            position === 2 && 'absolute top-3 z-20 rounded-full bg-white sm:top-5'
          }`}
        >
          {tagLine}
        </h3>
        <div
          className={`relative flex flex-col justify-between gap-4 sm:gap-6 ${
            position === 2 ? 'flex-col-reverse' : 'flex-col'
          }`}
        >
          <h1 className="text-bold max-w-[85%] px-3 text-[17.32px] leading-[140%] sm:max-w-[65%] sm:text-[24px]">
            {title}
          </h1>
          <p
            className={`px-3 text-[10.82px] font-normal leading-[156%] text-[#404040] sm:text-[16px] ${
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
        <button className="absolute !right-[30px] lg:bottom-6 bottom-3 z-20 rounded-full bg-[#6639CA] px-3 py-1.5 text-[11.55px] leading-[140%] font-semibold lg:font-medium transition-colors hover:bg-[#6639CA]/90 sm:right-4 sm:bottom-4 sm:px-4 sm:py-2 sm:text-base text-white">
          {buttonText}
        </button>
      </div>
    </section>
  );
};

export default HiwCard;
