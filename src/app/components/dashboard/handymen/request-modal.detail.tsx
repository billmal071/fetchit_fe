'use client';

import { Request } from '@/types/dashboard';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ArrowLeft, MapPin, Star } from 'lucide-react';
import Image from 'next/image';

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
              <Avatar className="h-20 w-20 border-2 border-purple-200">
                <AvatarImage src={user.avatar} alt={user.name} />
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
              <div>
                <h2 className="text-2xl font-bold text-gray-900">{user.name}</h2>
                <p className="text-gray-600 mb-2">{user.role}</p>
                <div className="flex items-center gap-4 text-sm text-gray-600">
                  <div className="flex items-center gap-1">
                    <MapPin className="h-4 w-4" />
                    <span>{user.location}</span>
                  </div>
                  {user.rating && (
                    <div className="flex items-center gap-1">
                      <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                      <span>{user.rating}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Job Description Section */}
          <div>
            <h3 className="font-semibold text-gray-900 mb-3">Job Description</h3>
            <p className="text-gray-700 leading-relaxed text-sm">
              {jobDescription}
            </p>
          </div>

          {/* Estimated Budget Section */}
          <div>
            <h3 className="font-semibold text-gray-900 mb-3">Estimated Budget</h3>
            <p className="text-gray-700 text-lg font-semibold">
              ₦{estimatedBudget.min.toLocaleString()} - ₦{estimatedBudget.max.toLocaleString()}
            </p>
          </div>

          {/* Images Section */}
          <div>
            <h3 className="font-semibold text-gray-900 mb-3">Images</h3>
            <div className="grid grid-cols-3 gap-3">
              {images.map((image, index) => (
                <div
                  key={index}
                  className="aspect-square rounded-lg overflow-hidden bg-gray-100 relative"
                >
                  <Image
                    src={image}
                    alt={`Job image ${index + 1}`}
                    fill
                    className="object-cover hover:scale-105 transition-transform"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 pt-4 border-t border-gray-200">
            <Button
              variant="outline"
              onClick={onDecline}
              className="flex-1"
            >
              Decline
            </Button>
            <Button
              onClick={onAccept}
              className="flex-1 bg-purple-600 hover:bg-purple-700 text-white"
            >
              Accept
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
