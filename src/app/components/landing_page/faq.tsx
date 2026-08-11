'use client';

import { useState, useEffect, useRef } from 'react';
import { Plus, Minus } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

const faqItems: FAQItem[] = [
  {
    id: '1',
    question: 'What exactly is Fetchi?',
    answer:
      'Fetchi is a convenience platform that connects users to trusted personal shoppers and skilled handymen. Whether you need someone to shop for you or help with errands, Fetchi gets it done quickly and reliably.',
  },
  {
    id: '2',
    question: 'Who are the personal shoppers?',
    answer:
      'Our personal shoppers are carefully vetted professionals who excel at finding exactly what you need. They have extensive retail knowledge and understand the latest trends and best deals.',
  },
  {
    id: '3',
    question: 'What types of handymen are on Fetchi?',
    answer:
      'We have a diverse range of skilled handymen including plumbers, electricians, carpenters, and general maintenance experts. All are background-checked and highly rated by our community.',
  },
  {
    id: '4',
    question: 'How do I know the workers are trustworthy?',
    answer:
      'All workers on Fetchi undergo thorough background checks and user verification. We also maintain a rating system where customers can review their experiences, and we take safety seriously with insurance coverage.',
  },
];

export function FAQSection() {
  const [expandedId, setExpandedId] = useState<string | null>('1');
  const sectionRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const itemsRef = useRef<HTMLDivElement>(null);

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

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

      // FAQ items stagger animation
      const items = itemsRef.current?.children;
      if (items) {
        gsap.fromTo(
          items,
          { opacity: 0, x: -30 },
          {
            opacity: 1,
            x: 0,
            duration: 0.6,
            stagger: 0.1,
            ease: 'expo.out',
            scrollTrigger: {
              trigger: itemsRef.current,
              start: 'top 85%',
              toggleActions: 'play none none none',
            },
          }
        );
      }
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  // Was a fixed w-[350px] until lg, which left tablets with a narrow column in
  // the middle of the page. Now fluid up to the 1092px design width.
  return (
    <div
      ref={sectionRef}
      className="mx-auto w-full max-w-[1092px] px-6 pt-4 pb-12 md:px-8"
      id="faqs"
    >
      <h2
        ref={titleRef}
        className="text-strong mb-5 text-center text-[22.4px] font-medium opacity-0 lg:mb-10 lg:text-[32px]"
      >
        Frequently Asked Questions
      </h2>

      <div ref={itemsRef} className="space-y-3">
        {faqItems.map((item) => (
          <div key={item.id} className="overflow-hidden rounded-lg opacity-0">
            <button
              onClick={() => toggleExpand(item.id)}
              className="bg-brand/60 hover:bg-brand flex w-full items-center justify-between py-[16.45px] pl-[13.74] text-white transition-colors lg:pr-[72.92px] lg:pl-[50px]"
            >
              <span className="text-left text-[17.32px] font-medium text-white lg:py-7 lg:text-[25px]">
                {item.question}
              </span>
              <div className="mr-5 ml-4 shrink-0">
                {/* White, not black: these sit on the purple bar, where black ink
                    was already hard to read and would stay so in either theme. */}
                {expandedId === item.id ? (
                  <Minus className="h-[9.12px] w-[8.2px] text-white transition-transform duration-200 sm:h-[25.06px] sm:w-[75.28px]" />
                ) : (
                  <Plus className="h-[8.42px] w-[8.2px] text-white transition-transform duration-200 sm:h-[26.06px] sm:w-[25.28px]" />
                )}
              </div>
            </button>

            <div
              className={`grid transition-all duration-300 ease-out ${
                expandedId === item.id ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
              }`}
            >
              <div className="overflow-hidden">
                <div className="pl:[13.74px] pr:[26.92px] pb:[25.67px] pt:[7.97px] border-brand bg-brand/60 border-t px-6 py-4 text-white lg:pt-[31px] lg:pr-[98px] lg:pb-[94px] lg:pl-[50px]">
                  <p className="text-[10.83px] leading-[15.62px] font-normal lg:text-[24px] lg:leading-[35px]">
                    {item.answer}
                  </p>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
