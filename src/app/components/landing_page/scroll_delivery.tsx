'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';
import DeliveryBike from './delivery_bike';

gsap.registerPlugin(ScrollTrigger);

export default function ScrollDelivery() {
  const bikeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!bikeRef.current) return;

    const ctx = gsap.context(() => {
      // Move bike across entire page
      gsap.to(bikeRef.current, {
        x: () => window.innerWidth * 0.8,
        ease: 'none',
        scrollTrigger: {
          trigger: document.body,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
        },
      });

      // Subtle riding bounce
      gsap.to(bikeRef.current, {
        y: -6,
        duration: 0.6,
        repeat: -1,
        yoyo: true,
        ease: 'power1.inOut',
      });

      // Package drop at FAQ (end)
      gsap.to('#delivery-package', {
        y: 16,
        scrollTrigger: {
          trigger: '#faqs',
          start: 'top 80%',
          end: 'top 60%',
          scrub: true,
        },
      });
    }, bikeRef);

    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={bikeRef}
      className="
        fixed
        bottom-6
        left-0
        z-50
        pointer-events-none
      "
    >
      <DeliveryBike />
    </div>
  );
}
