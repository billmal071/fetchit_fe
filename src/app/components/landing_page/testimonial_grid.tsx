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

  const gridAreas = generateGridAreas(defaultRowSpans);

  return (
    <div className="flex w-full flex-col items-center justify-center lg:mt-[100px] lg:pb-10" id='testimonials'>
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
