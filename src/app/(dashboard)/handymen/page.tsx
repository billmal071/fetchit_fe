'use client';

import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { RequestCard } from '@/app/components/dashboard/handymen/request-card';
import { RequestDetailModal } from '@/app/components/dashboard/handymen/request-modal.detail';
import { RequestTabs } from '@/app/components/dashboard/handymen/request-tab';
import { VerificationBanner } from '@/app/components/dashboard/handymen/verifiction-banner';
import { EmptyState } from '@/app/components/dashboard/handymen/empty-state';
import { mockRequests } from '@/lib/mock-data';
import { Request } from '@/types/dashboard';

export default function DashboardPage() {
  const [verificationStatus, setVerificationStatus] = useState<'unverified' | 'pending' | 'verified'>('unverified');
  const [activeTab, setActiveTab] = useState<'new' | 'ongoing' | 'completed'>('new');
  const [selectedRequest, setSelectedRequest] = useState<Request | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [requests, setRequests] = useState<Request[]>(mockRequests);

  useEffect(() => {
    const status = localStorage.getItem('handyman_verification_status') as 'unverified' | 'pending' | 'verified';
    if (status) {
      setVerificationStatus(status);
    }
  }, []);

  const filteredRequests = requests.filter((req) => req.status === activeTab);

  const handleAcceptRequest = (requestId: string) => {
    const request = requests.find((r) => r.id === requestId);
    if (request) {
      toast.success('New request accepted!', {
        description: `You accepted ${request.user.name}'s request`,
      });
      setRequests((prev) =>
        prev.map((r) => (r.id === requestId ? { ...r, status: 'ongoing' as const } : r))
      );
      if (showDetailModal) setShowDetailModal(false);
    }
  };

  const handleDeclineRequest = (requestId: string) => {
    setRequests((prev) => prev.filter((r) => r.id !== requestId));
    toast.info('Request declined');
    if (showDetailModal) setShowDetailModal(false);
  };

  const handleCompleteRequest = (requestId: string) => {
    const request = requests.find((r) => r.id === requestId);
    if (request) {
      setRequests((prev) =>
        prev.map((r) => (r.id === requestId ? { ...r, status: 'completed' as const } : r))
      );
      toast.success('Request completed!');
    }
  };

  const handleDeleteRequest = (requestId: string) => {
    setRequests((prev) => prev.filter((r) => r.id !== requestId));
    toast.success('Request deleted');
  };

  const handleViewDetails = (request: Request) => {
    setSelectedRequest(request);
    setShowDetailModal(true);
  };

  const handleBannerClick = () => {
    if (verificationStatus === 'unverified') {
      toast.success('Redirecting to verification form...');
      window.location.href = '/onboarding/personal-details?type=handyman';
    } else if (verificationStatus === 'verified') {
      toast.success('Redirecting to profile completion...');
      window.location.href = '/onboarding/personal-details?type=handyman';
    }
  };

  return (
    <div className="relative">
      <div className="max-w-7xl mx-auto px-6">
        <div className="py-6">
          <VerificationBanner status={verificationStatus} onBannerClick={handleBannerClick} />
        </div>

        <div className="mt-8 mb-6">
          <RequestTabs activeTab={activeTab} onTabChange={setActiveTab} />
        </div>

        <div className="space-y-[25px] pb-6">
          {/* Design node 2812:587 sits on the *unverified* dashboard: until a
              handyman is verified their requests are locked, so they see the
              "complete your profile" empty state instead of any cards. */}
          {verificationStatus !== 'verified' ? (
            <div className="py-6">
              <EmptyState />
            </div>
          ) : filteredRequests.length === 0 ? (
            <div className="py-6">
              <EmptyState
                message={
                  activeTab === 'new'
                    ? 'No new requests yet'
                    : activeTab === 'ongoing'
                      ? 'No ongoing requests'
                      : 'No completed requests'
                }
              />
            </div>
          ) : (
            filteredRequests.map((request) => (
              <RequestCard
                key={request.id}
                request={request}
                tabType={activeTab}
                onViewDetails={() => handleViewDetails(request)}
                onAccept={() => handleAcceptRequest(request.id)}
                onDecline={() => handleDeclineRequest(request.id)}
                onComplete={() => handleCompleteRequest(request.id)}
                onChat={() => toast.success('Opening chat...')}
                onDelete={() => handleDeleteRequest(request.id)}
              />
            ))
          )}
        </div>

        {showDetailModal && selectedRequest && (
          <RequestDetailModal
            request={selectedRequest}
            onBack={() => setShowDetailModal(false)}
            onAccept={() => handleAcceptRequest(selectedRequest.id)}
            onDecline={() => handleDeclineRequest(selectedRequest.id)}
          />
        )}
      </div>
    </div>
  );
}
