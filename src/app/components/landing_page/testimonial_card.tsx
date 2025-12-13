// components/testimonials/TestimonialCard.tsx
import Image from "next/image";

interface TestimonialCardProps {
  name: string;
  text: string;
  image: string;
  gridArea: string;
}

export function TestimonialCard({ name, text, image, gridArea }: TestimonialCardProps) {
  return (
    <div
      className="bg-[#A983FF] p-6 rounded-2xl flex flex-col gap-4 md:[grid-area:var(--area)]"
      style={{ ["--area" as any]: gridArea }}
    >
      <div className="w-14 h-14 relative rounded-full overflow-hidden">
        <Image
          src={image}
          alt={name}
          fill
          className="object-cover"
          sizes="56px"
        />
      </div>

      <h3 className="font-semibold text-white text-lg">{name}</h3>
      <p className="text-white/80 leading-relaxed">{text}</p>
    </div>
  );
}
