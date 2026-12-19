import React, { useState } from 'react';
import { Request } from '@/types/dashboard';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ArrowLeft } from 'lucide-react';
import Image from 'next/image';
import { ImageGalleryModal } from './image-gallery-modal';
import type { KnownApplicationStatus } from '@/types/handyman';

interface RequestDetailModalProps {
  request: Request;
  onBack: () => void;
  onAccept?: () => void;
  onDecline?: () => void;
  applicationStatus?: KnownApplicationStatus;
  /** Hides Apply and Decline for a job that is already under way or finished. */
  readOnly?: boolean;
}

export function RequestDetailModal({
  request,
  onBack,
  onAccept,
  onDecline,
  applicationStatus,
  readOnly,
}: RequestDetailModalProps) {
  const { user, jobDescription, estimatedBudget, images } = request;
  const [selectedImageIndex, setSelectedImageIndex] = useState<number | null>(null);

  const initials = user.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase();

  return (
    <div className="fixed inset-0 bg-opacity-40 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-surface rounded-lg shadow-lg max-w-2xl w-full my-8">
        {/* Header with Back Button */}
        <div className="border-b border-hairline p-6">
          <Button
            variant="ghost"
            onClick={onBack}
            className="gap-2 mb-4"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* User Profile Section */}
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <Avatar className={`h-20 w-20 border-2 ${user.isOnline ? 'border-[#00FF00]' : 'border-transparent'}`}>
                <AvatarImage src={user.avatar} alt={user.name} />
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
              <div>
                <h2 className="text-2xl font-bold text-strong">{user.name}</h2>
                <p className="text-sm text-strong mb-2">Service requested: <span className="font-medium text-strong">{user.role}</span></p>
                <div className="flex items-center text-xs text-subtle">
                  <span>{user.location}</span>
                  <span className="mx-2">•</span>
                  <span>{new Date(request.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' })}</span>
                  {user.distance && (
                    <>
                      <span className="mx-2">•</span>
                      <span>{user.distance}km away</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              {readOnly ? null : applicationStatus === 'PENDING' ? (
                <span role="status" className="font-ui text-sm font-semibold text-accent-yellow-foreground">
                  Waiting for customer approval
                </span>
              ) : applicationStatus === 'ACCEPTED' ? (
                <span role="status" className="font-ui text-sm font-semibold text-brand">
                  Customer accepted — this job is in Ongoing
                </span>
              ) : applicationStatus === 'REJECTED' ? (
                <span role="status" className="font-ui text-sm font-semibold text-body">
                  Customer declined
                </span>
              ) : (
                <>
                  <Button
                    variant="outline"
                    onClick={onDecline}
                    className="bg-surface-muted border-none hover:bg-surface-muted text-strong px-6"
                  >
                    Decline
                  </Button>
                  <Button
                    onClick={onAccept}
                    className="bg-brand hover:bg-brand-hover text-white px-6"
                  >
                    Apply
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Job Description Section */}
          <div>
            <h3 className="font-semibold text-sm text-strong mb-3">Job Description</h3>
            <div className="bg-brand/10 rounded-xl p-4">
              <p className="text-body leading-relaxed text-sm">
                {jobDescription}
              </p>
            </div>
          </div>

          {/* Estimated Budget Section */}
          <div>
            <h3 className="font-semibold text-sm text-strong mb-3">Estimated Budget</h3>
            <div className="bg-brand/10 rounded-xl p-4">
              <p className="text-body text-sm font-semibold">
                {estimatedBudget.min || estimatedBudget.max
                  ? `₦${estimatedBudget.min.toLocaleString()} - ₦${estimatedBudget.max.toLocaleString()}`
                  : 'The customer didn’t give a budget.'}
              </p>
            </div>
          </div>

          {/* Images Section */}
          <div>
            <h3 className="font-semibold text-sm text-strong mb-3">Images</h3>
            <div className="bg-brand/10 rounded-xl p-4 flex gap-3">
              {images.length === 0 && <p className="text-body text-sm">No images added.</p>}
              {images.map((image, index) => (
                <button
                  key={index}
                  onClick={() => setSelectedImageIndex(index)}
                  className="aspect-square w-24 rounded-lg overflow-hidden bg-surface-muted relative hover:opacity-90 transition-opacity"
                >
                  <Image
                    src={image}
                    alt={`Job image ${index + 1}`}
                    fill
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Image Gallery Modal */}
      {selectedImageIndex !== null && (
        <ImageGalleryModal
          images={images}
          initialIndex={selectedImageIndex}
          onClose={() => setSelectedImageIndex(null)}
        />
      )}
    </div>
  );
}
