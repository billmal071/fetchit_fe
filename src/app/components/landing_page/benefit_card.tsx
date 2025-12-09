interface BenefitCardProps {
  title: string;
  description: string;
  icon: React.ReactNode; // now supports <Image />
  iconBg?: 'purple' | 'white';
}

export default function BenefitCard({
  title,
  description,
  icon,
  iconBg = 'purple',
}: BenefitCardProps) {
  return (
    <div className="flex h-[280px] w-[280px] flex-col justify-between rounded-2xl bg-black px-5 py-5 lg:px-[30px] lg:py-[43px] shadow-lg lg:h-[400px] lg:w-[400px]">
      {/* Top Row */}
      <div className="flex items-start justify-between">
        <div className="gap[11.3px] lg:gap-4">
          <h3 className="mb-2 text-sm font-bold text-white lg:text-[20px]">{title}</h3>
          <p className="max-w-[300px] text-[9.8px] leading-[17.5px] font-medium text-[#EDEDED] lg:text-[14px] lg:leading-[25px]">
            {description}
          </p>
        </div>

        {/* Small Arrow */}
        <span className="flex h-[30px] w-[30px] items-center justify-center rounded-md bg-[#6B46C1] text-xs text-white">
          ↗
        </span>
      </div>

      <div className="mx-auto h-0.5 w-30 bg-linear-to-r from-[#1f1900] via-[#cdab2d] to-[#1f1900] blur-[1px]"></div>

      {/* Icon Box */}
      <div
        className={`flex h-[129.5px] w-[238px] items-center justify-center rounded-xl lg:h-[185px] lg:w-[340px] ${iconBg === 'white' ? 'bg-white' : 'bg-[#6B46C1]'} `}
      >
        {/* ICON SIZE CONTROLLED HERE */}
        <div className="flex h-14 w-20 items-center justify-center lg:h-14 lg:w-20">{icon}</div>
      </div>
    </div>
  );
}
