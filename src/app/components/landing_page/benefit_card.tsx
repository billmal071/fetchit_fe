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
      <CardBody className="flex h-[280px] w-[280px] flex-col justify-between rounded-2xl bg-black px-5 py-5 lg:px-[30px] lg:py-[43px] shadow-lg lg:h-[400px] lg:w-[400px] group">
        {/* Top Row */}
        <div className="flex items-start justify-between">
          <div className="gap[11.3px] lg:gap-4">
            <CardItem translateZ={30}>
              <h3 className="mb-2 text-sm font-bold text-white lg:text-[20px]">{title}</h3>
            </CardItem>
            <CardItem translateZ={20}>
              <p className="max-w-[300px] text-[9.8px] leading-[17.5px] font-medium text-[#EDEDED] lg:text-[14px] lg:leading-[25px]">
                {description}
              </p>
            </CardItem>
          </div>

          {/* Small Arrow */}
          <CardItem translateZ={40} className="flex-shrink-0">
            <span className="flex h-[30px] w-[30px] items-center justify-center rounded-md bg-[#6B46C1] text-xs text-white transition-transform duration-200 group-hover:scale-110">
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
            className={`flex h-[129.5px] w-[238px] items-center justify-center rounded-xl lg:h-[185px] lg:w-[340px] transition-shadow duration-200 group-hover:shadow-xl ${iconBg === 'white' ? 'bg-white' : 'bg-[#6B46C1]'}`}
          >
            <div className="flex h-14 w-20 items-center justify-center lg:h-14 lg:w-20">{icon}</div>
          </div>
        </CardItem>
      </CardBody>
    </CardContainer>
  );
}
