import Image from 'next/image';
import BenefitCard from './benefit_card';

export default function Benefits() {
  const benefits = [
    {
      title: 'Verified & Trusted Providers',
      description:
        'All personal shoppers and handymen are vetted to ensure professionalism and safety.',
      icon: (
        <Image
          src="/Frame1.svg"
          alt="Shield Icon"
          width={120}
          height={120}
          className="object-contain"
        />
      ),
      iconBg: 'purple' as const,
    },
    {
      title: 'Transparent Pricing',
      description: 'Know the cost upfront before booking. No hidden fees, no surprises.',
      icon: (
        <Image
          src="/Frame.svg"
          alt="Dollar Icon"
          width={120}
          height={120}
          className="object-contain"
        />
      ),
      iconBg: 'white' as const,
    },
    {
      title: 'Fast Support Team',
      description: 'Enjoy quick assistance anytime you need help with a request or booking.',
      icon: (
        <Image
          src="/Vector.svg"
          alt="Support Icon"
          width={120}
          height={120}
          className="object-contain"
        />
      ),
      iconBg: 'purple' as const,
    },
  ];

  return (
    <section className="mt-30 h-[1044px] w-full bg-[url('/mobile_bg.png')] bg-contain bg-center px-4 py-16 pt-15 lg:h-[650px] lg:bg-[url('/desktop_bg.png')]">
      {/* Title */}
      <h2 className="mb-10 text-center text-[17.92px] font-medium text-black md:text-[32px]">
        Exclusive Benefits of Using Fetchit
      </h2>

      {/* Cards Layout */}
      <div className="mx-auto flex max-w-screen-2xl flex-col items-center justify-center gap-[12.6px] md:flex-row lg:gap-[18px]">
        {benefits.map((item, index) => (
          <BenefitCard
            key={index}
            title={item.title}
            description={item.description}
            icon={item.icon}
            iconBg={item.iconBg}
          />
        ))}
      </div>
    </section>
  );
}
