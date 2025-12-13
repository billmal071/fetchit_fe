'use client';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { TestimonialCard } from './testimonial_card';
import {
  testimonials,
  defaultRowSpans,
  generateGridAreas,
  type Testimonial,
} from './testimonial_data';

gsap.registerPlugin(ScrollTrigger);

export function TestimonialsGrid() {
  const gridRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);

  // GSAP scroll-triggered entrance animation
  useEffect(() => {
    if (!gridRef.current || hasAnimated.current) return;

    const cards = gridRef.current.querySelectorAll('.testimonial-card');

    // Set initial state
    gsap.set(cards, {
      opacity: 0,
      y: 60,
      scale: 0.9,
    });

    // Create staggered entrance animation
    ScrollTrigger.create({
      trigger: gridRef.current,
      start: 'top 80%',
      onEnter: () => {
        if (hasAnimated.current) return;
        hasAnimated.current = true;

        gsap.to(cards, {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.6,
          stagger: {
            amount: 0.8,
            from: 'random',
          },
          ease: 'back.out(1.2)',
        });
      },
    });

    return () => {
      ScrollTrigger.getAll().forEach(trigger => trigger.kill());
    };
  }, []);

  const gridAreas = generateGridAreas(defaultRowSpans);

  return (
    <div className="flex w-full flex-col items-center justify-center lg:mt-[100px] lg:pb-10">
      <h1>Testimonials - Meet Our Experts</h1>
      <div className="mt-30 flex w-full justify-center bg-contain bg-center px-4 py-16 pt-15 lg:h-[1500px] lg:bg-[url('/Testimonial_bg.png')]">
        <div
          ref={gridRef}
          className="testimonials-grid mx-auto flex max-w-6xl flex-col gap-2 px-[27px] md:grid md:gap-3 md:px-0 [w-334px]"
          style={{
            gridTemplateColumns: 'repeat(3, 1fr)',
            gridTemplateRows: 'repeat(10, 1fr)',
            gridTemplateAreas: gridAreas,
          }}
        >
          {testimonials.map((item: Testimonial) =>
            item.name && item.text && item.image && item.bio ? (
              <TestimonialCard
                key={item.id}
                name={item.name}
                text={item.text}
                image={item.image}
                bio={item.bio}
                gridArea={item.gridArea}
                className="testimonial-card"
              />
            ) : (
              <div
                key={item.id}
                className="hidden md:block"
                style={{ gridArea: item.gridArea }}
              />
            )
          )}
        </div>
      </div>
    </div>
  );
}
