import React, { useState } from 'react';
import { Request } from '@/types/dashboard';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ArrowLeft } from 'lucide-react';
import Image from 'next/image';
import { ImageGalleryModal } from './image-gallery-modal';

interface RequestDetailModalProps {
  request: Request;
  onBack: () => void;
  onAccept?: () => void;
  onDecline?: () => void;
}

export function RequestDetailModal({
  request,
  onBack,
  onAccept,
  onDecline,
}: RequestDetailModalProps) {
  const { user, jobDescription, estimatedBudget, images } = request;
  const [selectedImageIndex, setSelectedImageIndex] = useState<number | null>(null);

  const initials = user.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase();

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-lg shadow-lg max-w-2xl w-full my-8">
        {/* Header with Back Button */}
        <div className="border-b border-gray-200 p-6">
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
                <h2 className="text-2xl font-bold text-gray-900">{user.name}</h2>
                <p className="text-sm text-gray-800 mb-2">Service requested: <span className="font-medium text-gray-900">{user.role}</span></p>
                <div className="flex items-center text-xs text-gray-500">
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

            {/* Accept / Decline Buttons (moved to header) */}
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={onDecline}
                className="bg-gray-100 border-none hover:bg-gray-200 text-gray-900 px-6"
              >
                Decline
              </Button>
              <Button
                onClick={onAccept}
                className="bg-purple-600 hover:bg-purple-700 text-white px-6"
              >
                Accept
              </Button>
            </div>
          </div>

          {/* Job Description Section */}
          <div>
            <h3 className="font-semibold text-sm text-gray-900 mb-3">Job Description</h3>
            <div className="bg-purple-50 rounded-xl p-4">
              <p className="text-gray-700 leading-relaxed text-sm">
                {jobDescription}
              </p>
            </div>
          </div>

          {/* Estimated Budget Section */}
          <div>
            <h3 className="font-semibold text-sm text-gray-900 mb-3">Estimated Budget</h3>
            <div className="bg-purple-50 rounded-xl p-4">
              <p className="text-gray-700 text-sm font-semibold">
                ₦{estimatedBudget.min.toLocaleString()} - ₦{estimatedBudget.max.toLocaleString()}
              </p>
            </div>
          </div>

          {/* Images Section */}
          <div>
            <h3 className="font-semibold text-sm text-gray-900 mb-3">Images</h3>
            <div className="bg-purple-50 rounded-xl p-4 flex gap-3">
              {images.map((image, index) => (
                <button
                  key={index}
                  onClick={() => setSelectedImageIndex(index)}
                  className="aspect-square w-24 rounded-lg overflow-hidden bg-gray-100 relative hover:opacity-90 transition-opacity"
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
