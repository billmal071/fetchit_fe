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

  useEffect(() => {
    if (!gridRef.current) return;
    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray('.testimonial-card');

      gsap.fromTo(
        cards,
        { opacity: 0, y: 15 },
        {
          opacity: 1,
          y: 0,
          duration: 0.6,
          stagger: 0.08,
          ease: 'power1.out',
          scrollTrigger: {
            trigger: gridRef.current,
            start: 'top 80%',
            toggleActions: 'play none none none',
          },
        }
      );
    }, gridRef);

    return () => ctx.revert();
  }, []);

  if (testimonials.length === 0) return null;

  const gridAreas = generateGridAreas(defaultRowSpans);

  // Spacing matches the other section headings: ~20px gap under the title on
  // mobile, 40px from lg — it used to be a 120px chasm.
  return (
    <div
      className="mt-16 flex w-full flex-col items-center justify-center px-6 md:mt-20 lg:pb-10"
      id="testimonials"
    >
      <h2 className="text-strong mb-5 text-center text-xl font-medium lg:mb-8 lg:text-2xl xl:text-[28px]">
        Testimonials - Meet Our Experts
      </h2>
      {/* The tile artwork is near-white, so it only shows in light mode —
          in dark it would read as a big white slab behind the cards. */}
      <div className="flex w-full justify-center bg-contain bg-center py-4 lg:bg-[url('/Testimonial_bg.png')] lg:bg-cover lg:py-12 lg:dark:bg-none">
        <div
          ref={gridRef}
          className="testimonials-grid mx-auto flex w-full max-w-6xl flex-col gap-2 md:grid md:gap-3"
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
                className="testimonial-card opacity-0"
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
