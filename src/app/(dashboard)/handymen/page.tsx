'use client';

import { useState, useEffect } from 'react';
import { MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { RequestCard } from '@/app/components/dashboard/handymen/request-card';
import { RequestDetailModal } from '@/app/components/dashboard/handymen/request-modal.detail';
import { RequestTabs } from '@/app/components/dashboard/handymen/request-tab';
import { VerificationBanner } from '@/app/components/dashboard/handymen/verifiction-banner';
import { EmptyState } from '@/app/components/dashboard/handymen/empty-state';
import { ChatModal } from '@/app/components/dashboard/handymen/chat-modal';
import { mockRequests } from '@/lib/mock-data';
import { Request } from '@/types/dashboard';

 

export default function DashboardPage() {
  const [verificationStatus, setVerificationStatus] = useState<'unverified' | 'pending' | 'verified'>('unverified');
  const [activeTab, setActiveTab] = useState<'new' | 'ongoing' | 'completed'>('new');
  const [selectedRequest, setSelectedRequest] = useState<Request | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [requests, setRequests] = useState<Request[]>(mockRequests);
  const [isChatOpen, setIsChatOpen] = useState(false);

 

  useEffect(() => {
    const status = localStorage.getItem('handyman_verification_status') as 'unverified' | 'pending' | 'verified';
    if (status) {
      setVerificationStatus(status);
    }
  }, []);

  // Filter requests by tab
  const filteredRequests = requests.filter((req) => req.status === activeTab);

  // Handle accepting a request
  const handleAcceptRequest = (requestId: string) => {
    const request = requests.find((r) => r.id === requestId);
    if (request) {
      toast.success('New request accepted!', {
        description: `You accepted ${request.user.name}'s request`,
      });

      // Update request status to ongoing
      setRequests((prev) =>
        prev.map((r) =>
          r.id === requestId ? { ...r, status: 'ongoing' as const } : r
        )
      );

      // If detail modal was open, close it
      if (showDetailModal) {
        setShowDetailModal(false);
      }
    }
  };

  // Handle declining a request
  const handleDeclineRequest = (requestId: string) => {
    setRequests((prev) => prev.filter((r) => r.id !== requestId));
    toast.info('Request declined');

    if (showDetailModal) {
      setShowDetailModal(false);
    }
  };

  // Handle completing a request
  const handleCompleteRequest = (requestId: string) => {
    const request = requests.find((r) => r.id === requestId);
    if (request) {
      setRequests((prev) =>
        prev.map((r) =>
          r.id === requestId ? { ...r, status: 'completed' as const } : r
        )
      );
      toast.success('Request completed!');
    }
  };

  // Handle deleting a request
  const handleDeleteRequest = (requestId: string) => {
    setRequests((prev) => prev.filter((r) => r.id !== requestId));
    toast.success('Request deleted');
  };

  // Handle viewing details
  const handleViewDetails = (request: Request) => {
    setSelectedRequest(request);
    setShowDetailModal(true);
  };

  // Handle banner click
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
        {/* Verification Banner */}
        <div className="py-6">
          <VerificationBanner status={verificationStatus} onBannerClick={handleBannerClick} />
        </div>

        {/* Tabs */}
        <div className="mt-8 mb-6">
          <RequestTabs activeTab={activeTab} onTabChange={setActiveTab} />
        </div>

        {/* Requests List */}
        <div className="space-y-4 pb-6">
          {verificationStatus !== 'verified' ? (
            <div className="py-6">
              <EmptyState />
            </div>
          ) : filteredRequests.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-500">
                {activeTab === 'new' && 'No new requests yet'}
                {activeTab === 'ongoing' && 'No ongoing requests'}
                {activeTab === 'completed' && 'No completed requests'}
              </p>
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
                onChat={() => {
                  toast.success('Opening chat...');
                }}
                onDelete={() => handleDeleteRequest(request.id)}
              />
            ))
          )}
        </div>

        {/* Detail Modal */}
        {showDetailModal && selectedRequest && (
          <RequestDetailModal
            request={selectedRequest}
            onBack={() => setShowDetailModal(false)}
            onAccept={() => handleAcceptRequest(selectedRequest.id)}
            onDecline={() => handleDeclineRequest(selectedRequest.id)}
          />
        )}
      </div>

      {/* Floating Chat Button */}
      <div
        className="fixed bottom-24 md:bottom-14 right-4 md:right-10 translate-x-[-20px] translate-y-[-20px] h-14 w-14 md:h-16 md:w-16 rounded-full bg-[#6639CA] hover:bg-purple-700 text-white shadow-[0_4px_14px_0_rgba(102,57,202,0.39)] flex flex-col items-center justify-center cursor-pointer z-[45] transition-transform hover:scale-105 md:h-[120px] md:w-[120px]"
        onClick={() => setIsChatOpen(!isChatOpen)}
      >
        <MessageCircle className="h-7 w-7 md:h-[67px] md:w-[72px]" />
      </div>

      {/* Chat Modal Overlay */}
      {isChatOpen && (
        <ChatModal onClose={() => setIsChatOpen(false)} />
      )}
    </div>
  );
}
