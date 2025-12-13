'use client';

import { useState } from 'react';
import { Plus, Minus } from 'lucide-react';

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

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  return (
    <div className="mx-auto w-[350px] max-w-screen-2xl px-4 py-12 lg:w-[1092px]">
      <h2 className="mb-5 text-center text-[22.4px] font-medium text-black lg:mb-10 lg:text-[32px]">
        Frequently Asked Questions
      </h2>

      <div className="space-y-3">
        {faqItems.map((item) => (
          <div key={item.id} className="overflow-hidden rounded-lg">
            <button
              onClick={() => toggleExpand(item.id)}
              className="flex w-full items-center justify-between bg-[#6639CA]/60 py-[16.45px] pl-[13.74] text-white transition-colors hover:bg-[#6639CA] lg:pr-[72.92px] lg:pl-[50px]"
            >
              <span className="text-left text-[17.32px] font-medium text-white lg:py-[60px] lg:text-[25px]">
                {item.question}
              </span>
              <div className="mr-5 ml-4 shrink-0">
                {expandedId === item.id ? (
                  <Minus className="h-[9.12px] w-[8.2px] text-black sm:h-[25.06px] sm:w-[75.28px]" />
                ) : (
                  <Plus className="h-[8.42px] w-[8.2px] text-black sm:h-[26.06px] sm:w-[25.28px]" />
                )}
              </div>
            </button>

            {expandedId === item.id && (
              <div className="pl:[13.74px] pr:[26.92px] pb:[25.67px] pt:[7.97px] border-t border-[#6639CA] bg-[#6639CA]/60 px-6 py-4 text-white lg:pt-[31px] lg:pr-[98px] lg:pb-[94px] lg:pl-[50px]">
                <p className="text-[10.83px] leading-[15.62px] font-normal lg:text-[24px] lg:leading-[35px]">
                  {item.answer}
                </p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
