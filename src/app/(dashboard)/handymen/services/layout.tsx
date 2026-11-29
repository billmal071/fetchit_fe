import { FeatureGate, FeatureUnavailable } from '@/components/feature-gate';

/** Opening this section directly while its feature is off shows a notice (the API answers 404 FEATURE_DISABLED). */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <FeatureGate flag="handyman_application_flows" fallback={<FeatureUnavailable />}>
      {children}
    </FeatureGate>
  );
}
