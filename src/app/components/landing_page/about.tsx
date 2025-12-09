'use client';

import Image from 'next/image';

export default function About() {
  return (
    <section className="mx-auto w-full max-w-screen-2xl px-6 md:px-12 lg:px-20 md:mb-[74px] mb-[25px]">
      {/* Top Caption */}
      <p className="mb-10 text-center text-sm font-medium md:text-[32px]">
        Committed to simplifying <span className="text-[#6639CA]">everyday life.</span>
      </p>

      <div className="grid grid-cols-1 items-center gap-12 md:grid-cols-2">
        <div className="lg:max-w-[700px]">
          <h2 className="mb-5 text-[26px] leading-10 font-medium sm:text-5xl lg:text-[52px] lg:leading-20">
            We are Fetchit
          </h2>

          <p className="mb-[25px] text-[11px] leading-[17.5px] font-light text-black sm:text-[20px] lg:mb-5 lg:leading-[35px]">
            Fetchit is a lifestyle service platform built to simplify everyday living. We connect
            people to personal shoppers who help them buy essentials, and trusted handymen who
            assist with home repairs and services. Our goal is to make daily tasks easier, faster,
            and more reliable using technology and well-trained service providers.
          </p>

          <a
            href="#"
            className="text-[18px] font-normal text-[#6639CA] underline underline-offset-4"
          >
            Learn More →
          </a>
        </div>

        <div className="relative flex w-full lg:min-h-[465px] justify-center">
                 
          <div className="relative lg:-bottom-35 lg:left-30 -bottom-20 left-15 lg:h-[337.5px] lg:w-[337.5px] w-[202.5px] h-[202.5px] overflow-hidden rounded-xl shadow-md z-20">
            <Image src="/Frame 9.png" alt="Items" fill className="object-cover" />
          </div>
          <div className="absolute lg:h-[337.5px] lg:w-[337.5px] w-[202.5px] h-[202.5px] overflow-hidden rounded-xl shadow-md">
            <Image
              src="/Rectangle 8.png"
              alt="Driver"
              fill
              className="object-cover"
              priority
            />
          </div>          
        </div>
      </div>
    </section>
  );
}
