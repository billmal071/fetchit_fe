import type { Metadata } from 'next';
import { LegalHeader, LegalSection } from '@/app/components/legal/section';

export const metadata: Metadata = { title: 'Terms of Service | Fetchit' };

export default function TermsPage() {
  return (
    <>
      <LegalHeader
        title="Terms of Service"
        intro="Fetchit connects customers with independent handymen and personal shoppers."
      />
      <LegalSection
        title="Using Fetchit"
        points={[
          'Give accurate information about yourself and the work or shopping you need.',
          'Keep your sign-in details private.',
          'Use Fetchit only for lawful work and goods.',
        ]}
      />
      <LegalSection
        title="Handymen"
        points={[
          'Handymen work for themselves. They are not employed by Fetchit.',
          'Our team reviews a handyman’s documents before they can apply for jobs.',
          'You agree the price with the handyman and pay them directly.',
        ]}
      />
      <LegalSection
        title="Personal shopping"
        points={[
          'Item prices on a shopping list are estimates, because market prices change.',
          'Each shopper’s offer shows the estimated total, including delivery, service charge and VAT.',
          'You can cancel an order until the shopper confirms it.',
        ]}
      />
    </>
  );
}
