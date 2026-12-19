import type { Metadata } from 'next';
import Link from 'next/link';
import PageWrapper from '@/app/components/page_wrapper';
import { env } from '@/config/env';
import { SITE_LINKS } from '@/lib/site';

export const metadata: Metadata = { title: 'Help | Fetchit' };

const QUESTIONS = [
  {
    question: 'How do I hire a handyman?',
    answer:
      'Post a job with a description and address. Handymen apply, usually with a price, and you choose one. You then get their phone number to arrange the visit.',
  },
  {
    question: 'How do I get a personal shopper?',
    answer:
      'Choose a market and post your list. Shoppers send offers showing the estimated total, and you choose one.',
  },
  {
    question: 'How do I pay?',
    answer: 'You pay handymen directly. Paying for shopping in the app isn’t available yet.',
  },
  {
    question: 'Can I cancel?',
    answer:
      'You can cancel a handyman job until work starts, and a shopping order until the shopper confirms it.',
  },
];

const LINK = 'text-brand font-medium underline underline-offset-4';

export default function HelpPage() {
  return (
    <PageWrapper>
      <div className="font-ui text-body mx-auto flex max-w-3xl flex-col gap-8 px-6 py-10 text-sm leading-relaxed sm:text-base lg:pt-36 lg:pb-16">
        <h1 className="font-heading text-strong text-2xl font-bold sm:text-3xl">Help</h1>
        {QUESTIONS.map(({ question, answer }) => (
          <section key={question}>
            <h2 className="font-heading text-strong text-lg font-semibold">{question}</h2>
            <p className="mt-2">{answer}</p>
          </section>
        ))}
        {env.NEXT_PUBLIC_SUPPORT_EMAIL && (
          <section>
            <h2 className="font-heading text-strong text-lg font-semibold">Contact us</h2>
            <p className="mt-2">
              Email{' '}
              <a href={`mailto:${env.NEXT_PUBLIC_SUPPORT_EMAIL}`} className={LINK}>
                {env.NEXT_PUBLIC_SUPPORT_EMAIL}
              </a>
            </p>
          </section>
        )}
        <p>
          See also{' '}
          <Link href={SITE_LINKS.faq} className={LINK}>
            common questions
          </Link>
          , our{' '}
          <Link href={SITE_LINKS.terms} className={LINK}>
            Terms of Service
          </Link>{' '}
          and{' '}
          <Link href={SITE_LINKS.privacy} className={LINK}>
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </PageWrapper>
  );
}
