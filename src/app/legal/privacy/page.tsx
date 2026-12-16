import type { Metadata } from 'next';
import { LegalHeader, LegalSection } from '@/app/components/legal/section';

export const metadata: Metadata = { title: 'Privacy Policy | Fetchit' };

export default function PrivacyPage() {
  return (
    <>
      <LegalHeader
        title="Privacy Policy"
        intro="What Fetchit collects, and who else sees it."
      />
      <LegalSection
        title="What we collect"
        points={[
          'Your username, email address and phone number.',
          'The jobs and shopping lists you post, including addresses and any location you pin.',
          'From handymen and shoppers: profile details, and anything they send for review.',
          'Basic usage figures, through Vercel Analytics.',
        ]}
      />
      <LegalSection
        title="Who sees your details"
        points={[
          'When you hire a handyman, you can each see the other’s phone number.',
          'Shoppers making offers see your area and market, not your full address.',
          'Our team sees the documents that handymen and shoppers send for review.',
        ]}
      />
      <LegalSection
        title="On your device"
        points={[
          'We store your sign-in on your device so you stay signed in. Logging out removes it.',
          'Unfinished applications are saved on your device so you can continue them later.',
        ]}
      />
    </>
  );
}
