// components/testimonials/TestimonialCard.tsx
import Image from 'next/image';

interface TestimonialCardProps {
  name: string;
  text: string;
  image: string;
  bio: string;
  gridArea: string;
}

export function TestimonialCard({ name, text, image, bio, gridArea }: TestimonialCardProps) {
  return (
    <div
      className="flex flex-col gap-[38.21] rounded-2xl bg-[#6639CA]/55 p-6 md:px-5 md:py-10 md:[grid-area:var(--area)]"
      style={{ ['--area' as any]: gridArea }}
    >
      <div className="flex justify-start gap-[9.79px]">
        <div className="relative h-14 w-14 overflow-hidden rounded-full md:h-[70px] md:w-[70px]">
          <Image src={image} alt={name} fill className="object-cover" sizes="56px" />
        </div>
        <div className="gap-[5px]">
          <h3 className="text-lg font-medium text-white md:text-[18px]">{name}</h3>
          <p className='font-normal text-[10px] text-[#EDEDED]'> {bio}</p>
        </div>
      </div>
      <p className="leading-[160%] text-[#F5F5F5] font-normal text-[14px]">{text}</p>
    </div>
  );
}
