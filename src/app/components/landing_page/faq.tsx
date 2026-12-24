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
    question: 'What exactly is Fetchit?',
    answer:
      'Fetchit is a convenience platform that connects users to trusted personal shoppers and skilled handymen. Whether you need someone to shop for you or help with errands, Fetchit gets it done quickly and reliably.',
  },
  {
    id: '2',
    question: 'Who are the personal shoppers?',
    answer:
      'They are people who know their local markets. Each one applies with the markets and categories they cover, and our team reviews the application before they can take orders.',
  },
  {
    id: '3',
    question: 'What types of handymen are on Fetchit?',
    answer:
      'You can find plumbers, electricians, cleaners and general maintenance workers. Our team reviews each handyman’s documents before they can apply for jobs.',
  },
  {
    id: '4',
    question: 'How do I know the workers are trustworthy?',
    answer:
      'Handymen send us a government ID, a selfie and proof of address, and our team reviews them before they can apply for jobs. Personal shoppers are approved by our team before they can take orders.',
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
        className="text-strong mb-5 text-center text-xl font-medium opacity-0 lg:mb-8 lg:text-2xl xl:text-[28px]"
      >
        Frequently Asked Questions
      </h2>

      <div ref={itemsRef} className="space-y-3">
        {faqItems.map((item) => (
          <div key={item.id} className="overflow-hidden rounded-lg opacity-0">
            <button
              onClick={() => toggleExpand(item.id)}
              className="bg-brand/60 hover:bg-brand flex w-full items-center justify-between px-5 py-4 text-white transition-colors lg:px-8"
            >
              <span className="text-left text-sm font-medium text-white lg:py-2 lg:text-base">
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
                <div className="border-brand bg-brand/60 border-t px-5 py-4 text-white lg:px-8 lg:py-6">
                  <p className="text-xs font-normal leading-relaxed lg:text-sm">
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
