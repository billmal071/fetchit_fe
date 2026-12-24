import { FeatureGate, FeatureUnavailable } from '@/components/feature-gate';

/** Shows a notice when this section is opened while its feature is off. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <FeatureGate flag="shopper_marketplace" fallback={<FeatureUnavailable />}>
      {children}
    </FeatureGate>
  );
}
