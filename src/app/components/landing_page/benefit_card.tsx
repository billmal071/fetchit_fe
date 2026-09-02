'use client';

import { CardContainer, CardBody, CardItem } from '@/components/ui/3d-card';

interface BenefitCardProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  iconBg?: 'purple' | 'white';
}

export default function BenefitCard({
  title,
  description,
  icon,
  iconBg = 'purple',
}: BenefitCardProps) {
  return (
    <CardContainer containerClassName="py-0">
      {/* Deliberately a dark card in both themes. In dark mode it lifts to the
          raised surface and gains a hairline, so it separates from the page
          instead of merging into it as pure black would. */}
      <CardBody className="group dark:bg-surface-raised dark:border-hairline flex h-[260px] w-[260px] flex-col justify-between rounded-2xl bg-black px-5 py-5 shadow-lg dark:border lg:h-[300px] lg:w-[300px] lg:px-6 lg:py-7">
        {/* Top Row */}
        <div className="flex items-start justify-between">
          <div className="gap[11.3px] lg:gap-4">
            <CardItem translateZ={30}>
              <h3 className="mb-2 text-sm font-bold text-white lg:text-base">{title}</h3>
            </CardItem>
            <CardItem translateZ={20}>
              <p className="max-w-[300px] text-[10px] font-medium leading-relaxed text-[#EDEDED] lg:text-xs">
                {description}
              </p>
            </CardItem>
          </div>

          {/* Small Arrow */}
          <CardItem translateZ={40} className="flex-shrink-0">
            <span className="flex h-[30px] w-[30px] items-center justify-center rounded-md bg-brand text-xs text-white transition-transform duration-200 group-hover:scale-110">
              ↗
            </span>
          </CardItem>
        </div>

        <CardItem translateZ={10} className="w-full flex justify-center">
          <div className="h-0.5 w-30 bg-linear-to-r from-[#1f1900] via-[#cdab2d] to-[#1f1900] blur-[1px]"></div>
        </CardItem>

        {/* Icon Box */}
        <CardItem translateZ={50} className="w-full flex justify-center">
          <div
            className={`flex h-[120px] w-[220px] items-center justify-center rounded-xl lg:h-[140px] lg:w-[252px] transition-shadow duration-200 group-hover:shadow-xl ${iconBg === 'white' ? 'bg-white' : 'bg-brand'}`}
          >
            <div className="flex h-14 w-20 items-center justify-center lg:h-14 lg:w-20">{icon}</div>
          </div>
        </CardItem>
      </CardBody>
    </CardContainer>
  );
}
