'use client';

import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Request } from '@/types/dashboard';
import { MapPin, Star, MessageCircle, Trash2 } from 'lucide-react';

interface RequestCardProps {
  request: Request;
  tabType: 'new' | 'ongoing' | 'completed';
  onViewDetails?: () => void;
  onAccept?: () => void;
  onDecline?: () => void;
  onComplete?: () => void;
  onChat?: () => void;
  onDelete?: () => void;
}

export function RequestCard({
  request,
  tabType,
  onViewDetails,
  onAccept,
  onDecline,
  onComplete,
  onChat,
  onDelete,
}: RequestCardProps) {
  const { user } = request;
  const initials = user.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase();

  return (
    <div className="border border-gray-200 rounded-lg p-4 flex items-center justify-between hover:shadow-md transition-shadow">
      {/* Left - User Info */}
      <div className="flex items-center gap-4 flex-1">
        <Avatar className="h-16 w-16 border-2 border-purple-200">
          <AvatarImage src={user.avatar} alt={user.name} />
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>

        <div className="flex-1">
          <h3 className="font-semibold text-gray-900">{user.name}</h3>
          <p className="text-sm text-gray-600 mb-2">{user.role}</p>

          <div className="flex items-center gap-4 text-xs text-gray-500">
            <div className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              <span>{user.location}</span>
            </div>
            {user.distance && (
              <span>{user.distance} km away</span>
            )}
            {user.rating && (
              <div className="flex items-center gap-1">
                <Star className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />
                <span>{user.rating}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right - Actions */}
      <div className="flex items-center gap-2 ml-4">
        {tabType === 'new' && (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={onDecline}
              className="text-red-600 border-red-200 hover:bg-red-50"
            >
              Decline
            </Button>
            <Button
              variant="default"
              size="sm"
              onClick={onViewDetails}
              className="bg-purple-600 hover:bg-purple-700 text-white mr-2"
            >
              View Details
            </Button>
            <Button
              size="sm"
              onClick={onAccept}
              className="bg-purple-600 hover:bg-purple-700 text-white"
            >
              Accept
            </Button>
          </>
        )}

        {tabType === 'ongoing' && (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={onChat}
              className="gap-2"
            >
              <MessageCircle className="h-4 w-4" />
              Chat
            </Button>
            <Button
              size="sm"
              onClick={onComplete}
              className="bg-purple-600 hover:bg-purple-700 text-white"
            >
              Complete
            </Button>
          </>
        )}

        {tabType === 'completed' && (
          <Button
            variant="outline"
            size="sm"
            onClick={onDelete}
            className="text-red-600 border-red-200 hover:bg-red-50 gap-2"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </Button>
        )}
      </div>
    </div>
  );
}
