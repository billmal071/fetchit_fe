'use client';

import Image from 'next/image';
import Link from 'next/link';
import { SITE_LINKS } from '@/lib/site';
import {
  ArrowRight,
  CircleCheck,
  Handshake,
  Lock,
  MessageCircleQuestion,
  ReceiptText,
} from 'lucide-react';

const IDEAS = ['Weekly market run', 'Foodstuff for the month', 'Plumbing repair', 'House cleaning'];

const TRUST_POINTS = [
  { icon: Lock, label: 'Shoppers & handymen reviewed before they can take work', className: 'text-amber-500' },
  { icon: ReceiptText, label: 'See the full total before you choose a shopper', className: 'text-subtle' },
];

const STEPS = [
  { icon: MessageCircleQuestion, label: 'Request Help' },
  { icon: Handshake, label: 'Get A Trusted Helper' },
  { icon: CircleCheck, label: 'Get The Job Done' },
];

const pillClass =
  'font-ui inline-flex h-9 items-center gap-1.5 self-end rounded-full bg-white px-4 text-xs font-semibold text-black transition-colors hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand focus-visible:outline-none';

interface ServiceCardProps {
  image: string;
  points: string[];
  /** The card's call to action — a link or a button, styled as a white pill. */
  action: React.ReactNode;
}

/** Illustration on white over a purple panel listing what the service covers. */
function ServiceCard({ image, points, action }: ServiceCardProps) {
  return (
    <div className="border-hairline flex flex-col overflow-hidden rounded-3xl border bg-white">
      <div className="relative h-56 w-full sm:h-64">
        <Image src={image} alt="" fill sizes="(min-width: 1024px) 420px, 100vw" className="object-contain" />
      </div>
      <div className="flex flex-1 flex-col gap-4 bg-brand px-6 pt-5 pb-5">
        <ul className="font-ui list-disc space-y-2 pl-4 text-sm text-white">
          {points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
        {action}
      </div>
    </div>
  );
}

export default function CustomerDashboardPage() {
  return (
    <div className="grid w-full gap-6 lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-8">
      <div className="flex min-w-0 flex-col gap-8">
        <header>
          <h1 className="font-heading text-strong text-lg font-bold sm:text-xl">
            What do you need help with today?
          </h1>
          <p className="font-ui text-body mt-2 text-sm">
            Request a personal shopper or hire a trusted handyman in minutes.
          </p>
        </header>

        <div className="grid gap-6 sm:grid-cols-2">
          <ServiceCard
            image="/personalshopper.png"
            points={['Market runs', 'Foodstuff & groceries', 'Household items']}
            action={
              <Link href="/customer/requests/new?service=shopper" className={pillClass}>
                Request a Shopper
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            }
          />
          <ServiceCard
            image="/handyman.png"
            points={['Electrical', 'Cleaning', 'Repairs']}
            action={
              <Link href="/customer/requests/new" className={pillClass}>
                Hire a Handyman
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            }
          />
        </div>

        <section>
          <h2 className="font-heading text-strong mb-4 text-base font-semibold sm:text-lg">How Fetchit Works</h2>
          <ol className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-0">
            {STEPS.map(({ icon: Icon, label }, index) => (
              <li key={label} className="flex items-center">
                {index > 0 && (
                  <span aria-hidden className="border-subtle hidden w-10 border-t border-dashed sm:block" />
                )}
                <div className="border-brand/40 bg-brand-tint-strong flex h-24 w-32 flex-col items-center justify-center gap-2 rounded-xl border px-2">
                  <span className="bg-accent-yellow text-accent-yellow-foreground flex h-10 w-10 items-center justify-center rounded-full">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="font-ui text-strong text-center text-[11px] font-semibold">{label}</span>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <aside className="bg-surface-raised border-hairline h-fit rounded-2xl border p-5 shadow-md lg:sticky lg:top-24 lg:mt-14">
        <h2 className="font-heading text-strong text-base font-semibold">Ideas to get started</h2>
        <ul className="font-ui text-body mt-3 list-disc space-y-2 pl-8 text-xs">
          {IDEAS.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>

        <hr className="border-hairline my-4" />

        <ul className="font-ui text-body space-y-3 text-xs">
          {TRUST_POINTS.map(({ icon: Icon, label, className }) => (
            <li key={label} className="flex items-center gap-2">
              <Icon className={`h-3.5 w-3.5 shrink-0 ${className}`} aria-hidden />
              {label}
            </li>
          ))}
        </ul>

        <div className="font-ui text-subtle mt-8 flex justify-center gap-5 text-[11px]">
          <Link href={SITE_LINKS.about} className="hover:text-brand">
            About
          </Link>
          <Link href={SITE_LINKS.privacy} className="hover:text-brand">
            Privacy
          </Link>
          <Link href={SITE_LINKS.terms} className="hover:text-brand">
            Terms
          </Link>
          <Link href={SITE_LINKS.help} className="hover:text-brand">
            Help
          </Link>
        </div>
      </aside>
    </div>
  );
}
