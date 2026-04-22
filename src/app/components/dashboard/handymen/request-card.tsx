'use client';

import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Request } from '@/types/dashboard';
import { MessageCircle, Trash2, ArrowRight } from 'lucide-react';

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
        <Avatar className={`h-16 w-16 border-2 ${user.isOnline ? 'border-[#00FF00]' : 'border-transparent'}`}>
          <AvatarImage src={user.avatar} alt={user.name} />
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>

        <div className="flex-1">
          <h3 className="font-semibold text-gray-900">{user.name}</h3>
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
            
            {tabType === 'new' && onViewDetails && (
              <button
                onClick={onViewDetails}
                className="ml-4 flex items-center text-red-500 hover:text-red-600 transition-colors bg-transparent border-none p-0"
              >
                View details <ArrowRight className="h-3 w-3 ml-1" />
              </button>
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
