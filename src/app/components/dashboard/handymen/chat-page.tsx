'use client';

import { useState, useRef, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronDown,
  Search,
  Settings,
  Plus,
} from 'lucide-react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';

interface ChatUser {
  id: string;
  name: string;
  avatar: string;
}

interface Conversation {
  id: string;
  user: ChatUser;
  lastMessage: string;
  timestamp: string;
}

interface Message {
  id: string;
  text: string;
  sender: 'me' | 'them';
  timestamp: string;
  date?: string;
}

const CONVERSATIONS: Conversation[] = [
  {
    id: '1',
    user: {
      id: 'u1',
      name: 'Tony Adebayo',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop',
    },
    lastMessage: "I'm more concerned about the quality over the price if...",
    timestamp: '17:06',
  },
  {
    id: '2',
    user: {
      id: 'u2',
      name: 'Olaoluwa',
      avatar: 'https://images.unsplash.com/photo-1494790108755-2616b612b786?w=100&h=100&fit=crop',
    },
    lastMessage: "Alright, we'll need to buy those materials next week then!",
    timestamp: '17:06',
  },
  {
    id: '3',
    user: {
      id: 'u3',
      name: 'Toluwani',
      avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=100&h=100&fit=crop',
    },
    lastMessage: "I'm more concerned about the quality over the price if...",
    timestamp: '17:06',
  },
  {
    id: '4',
    user: {
      id: 'u4',
      name: 'Victor Desmond',
      avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&h=100&fit=crop',
    },
    lastMessage: "I'm more concerned about the quality over the price if...",
    timestamp: '17:06',
  },
];

const MESSAGES: Record<string, Message[]> = {
  '1': [
    { id: 'm1', text: 'Hello sir', sender: 'them', timestamp: '', date: 'Nov 27, 2025' },
    { id: 'm2', text: 'Good evening, sir!', sender: 'me', timestamp: '17:05' },
    { id: 'm3', text: 'How may I help you?', sender: 'me', timestamp: '17:05' },
    {
      id: 'm4',
      text: "Good evening,\n\nI've just relocated to Ekiti and need to fix the wiring in my apartment. Could you tell me what materials I'll need and how much they typically cost?",
      sender: 'them',
      timestamp: '17:06',
    },
  ],
  '2': [
    { id: 'm1', text: "Hello, are you available tomorrow?", sender: 'them', timestamp: '', date: 'Nov 27, 2025' },
    { id: 'm2', text: "Yes, what time works for you?", sender: 'me', timestamp: '17:00' },
    { id: 'm3', text: "Alright, we'll need to buy those materials next week then!", sender: 'them', timestamp: '17:06' },
  ],
};

function SkeletonChatItem() {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="w-11 h-11 rounded-full bg-gray-200 animate-pulse shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="h-3.5 bg-gray-200 rounded-full animate-pulse mb-2 w-3/4" />
        <div className="h-3 bg-gray-200 rounded-full animate-pulse w-full" />
      </div>
      <div className="h-3 bg-gray-200 rounded-full animate-pulse w-8 shrink-0" />
    </div>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <button
      onClick={onChange}
      aria-pressed={checked}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none',
        checked ? 'bg-[#6639CA]' : 'bg-gray-200'
      )}
    >
      <span
        className={cn(
          'inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform',
          checked ? 'translate-x-6' : 'translate-x-1'
        )}
      />
    </button>
  );
}

function ChatBubbleIllustration() {
  return (
    <div className="relative w-28 h-28 mb-6">
      <div className="absolute inset-2 bg-gray-100 rounded-full" />
      {/* Yellow bubble bottom-left */}
      <div className="absolute bottom-3 left-1 w-16 h-11 bg-amber-400 rounded-2xl rounded-bl-none flex items-center justify-center gap-1.5 shadow-md z-10">
        <div className="w-2 h-2 rounded-full bg-amber-700 opacity-80" />
        <div className="w-2 h-2 rounded-full bg-amber-700 opacity-80" />
        <div className="w-2 h-2 rounded-full bg-amber-700 opacity-80" />
      </div>
      {/* Purple bubble top-right */}
      <div className="absolute top-3 right-1 w-14 h-10 bg-[#6639CA] rounded-2xl rounded-tr-none flex items-center justify-center gap-1 shadow-md z-10">
        <div className="w-1.5 h-1.5 rounded-full bg-purple-200 opacity-90" />
        <div className="w-1.5 h-1.5 rounded-full bg-purple-200 opacity-90" />
        <div className="w-1.5 h-1.5 rounded-full bg-purple-200 opacity-90" />
      </div>
    </div>
  );
}

export function ChatPage() {
  const router = useRouter();
  const [isLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [showMobileConversation, setShowMobileConversation] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [activeStatus, setActiveStatus] = useState(true);
  const [acceptRequests, setAcceptRequests] = useState(true);
  const [messageText, setMessageText] = useState('');
  const settingsRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setShowSettings(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation]);

  const filteredConversations = CONVERSATIONS.filter((c) =>
    c.user.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const currentMessages = activeConversation ? (MESSAGES[activeConversation.id] ?? []) : [];

  const handleSelectConversation = (conv: Conversation) => {
    setActiveConversation(conv);
    setShowMobileConversation(true);
    setShowSettings(false);
  };

  const handleBackToList = () => {
    setShowMobileConversation(false);
  };

  return (
    <div className="flex h-full overflow-hidden bg-white">
      {/* ── LEFT PANEL: Conversation list ── */}
      <div
        className={cn(
          'flex flex-col border-r border-gray-200 bg-white',
          'w-full md:w-[360px] md:flex shrink-0',
          showMobileConversation ? 'hidden' : 'flex'
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-gray-100">
          <div className="flex items-center gap-1">
            <button
              onClick={() => router.push('/handymen')}
              className="p-1.5 rounded-full hover:bg-gray-100 transition-colors text-gray-700"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h2 className="font-semibold text-[18px] text-gray-900">Chat</h2>
          </div>
          <button className="p-2 rounded-full hover:bg-gray-100 transition-colors text-gray-600">
            <Settings className="w-5 h-5" />
          </button>
        </div>

        {/* Search */}
        <div className="px-4 pt-3 pb-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search"
              className="w-full pl-9 pr-4 py-2.5 bg-[#F8F8F8] rounded-xl text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-300 transition-all"
            />
          </div>
        </div>

        {/* Conversation list */}
        <div className="flex-1 overflow-y-auto pb-16 md:pb-0">
          {isLoading ? (
            <>
              <SkeletonChatItem />
              <SkeletonChatItem />
              <SkeletonChatItem />
              <SkeletonChatItem />
            </>
          ) : filteredConversations.length === 0 ? (
            <p className="text-center text-sm text-gray-400 py-8 px-4">No conversations found</p>
          ) : (
            filteredConversations.map((conv) => (
              <div
                key={conv.id}
                onClick={() => handleSelectConversation(conv)}
                className={cn(
                  'flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors hover:bg-gray-50 active:bg-gray-100',
                  activeConversation?.id === conv.id && 'bg-gray-50'
                )}
              >
                <div className="relative w-11 h-11 shrink-0 rounded-full overflow-hidden">
                  <Image
                    src={conv.user.avatar}
                    alt={conv.user.name}
                    fill
                    className="object-cover"
                    sizes="44px"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="font-medium text-[14px] text-gray-900 truncate leading-tight">
                      {conv.user.name}
                    </span>
                    <span className="text-[11px] text-gray-400 ml-2 shrink-0">{conv.timestamp}</span>
                  </div>
                  <p className="text-[12px] text-gray-500 truncate leading-tight">{conv.lastMessage}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* ── RIGHT PANEL: Conversation view or empty state ── */}
      <div
        className={cn(
          'flex-1 flex flex-col h-full min-w-0 bg-white',
          showMobileConversation ? 'flex' : 'hidden md:flex'
        )}
      >
        {activeConversation ? (
          <>
            {/* Conversation header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 shrink-0">
              <div className="flex items-center gap-2.5">
                {/* Mobile back button */}
                <button
                  onClick={handleBackToList}
                  className="md:hidden p-1.5 -ml-1 rounded-full hover:bg-gray-100 transition-colors text-gray-700"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <div className="relative w-10 h-10 shrink-0 rounded-full overflow-hidden">
                  <Image
                    src={activeConversation.user.avatar}
                    alt={activeConversation.user.name}
                    fill
                    className="object-cover"
                    sizes="40px"
                  />
                </div>
                <span className="font-semibold text-[15px] text-gray-900">
                  {activeConversation.user.name}
                </span>
              </div>

              {/* Header right actions */}
              <div className="flex items-center gap-1" ref={settingsRef}>
                <div className="relative">
                  <button
                    onClick={() => setShowSettings((v) => !v)}
                    className={cn(
                      'w-9 h-9 flex items-center justify-center rounded-full transition-all',
                      showSettings
                        ? 'bg-amber-400 text-white ring-2 ring-amber-300 ring-offset-1'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    )}
                  >
                    <Settings className="w-[18px] h-[18px]" />
                  </button>

                  {/* Settings dropdown */}
                  {showSettings && (
                    <div className="absolute right-0 top-[calc(100%+8px)] w-60 bg-white rounded-2xl shadow-[0_4px_24px_rgba(0,0,0,0.12)] border border-gray-100 py-2 z-50">
                      <h4 className="px-4 pt-2 pb-3 font-semibold text-[15px] text-gray-900 border-b border-gray-100">
                        Settings
                      </h4>
                      <div className="px-4 py-3 flex items-center justify-between">
                        <span className="text-[14px] text-gray-700">Active Status</span>
                        <Toggle checked={activeStatus} onChange={() => setActiveStatus((v) => !v)} />
                      </div>
                      <div className="px-4 py-3 flex items-center justify-between">
                        <span className="text-[14px] text-gray-700 leading-tight pr-4">
                          Accept New Chat Requests
                        </span>
                        <Toggle checked={acceptRequests} onChange={() => setAcceptRequests((v) => !v)} />
                      </div>
                      <div className="px-4 py-3 flex items-center justify-between hover:bg-gray-50 cursor-pointer rounded-lg mx-1 transition-colors">
                        <span className="text-[14px] text-gray-700">Blocked Users</span>
                        <span className="min-w-[20px] h-5 flex items-center justify-center bg-red-500 text-white text-[11px] font-semibold rounded-full px-1.5">
                          1
                        </span>
                      </div>
                      <div className="px-4 py-3 hover:bg-gray-50 cursor-pointer rounded-lg mx-1 transition-colors">
                        <span className="text-[14px] text-gray-700">Report</span>
                      </div>
                    </div>
                  )}
                </div>

                <button className="w-9 h-9 flex items-center justify-center rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors ml-1">
                  <ChevronDown className="w-[18px] h-[18px]" />
                </button>
              </div>
            </div>

            {/* Messages area */}
            <div className="flex-1 overflow-y-auto px-4 py-5 space-y-2">
              {currentMessages.map((msg, idx) => (
                <div key={msg.id}>
                  {msg.date && (
                    <div className="flex justify-center mb-4 mt-1">
                      <span className="text-[12px] text-gray-400 bg-gray-100 px-3 py-1 rounded-full">
                        {msg.date}
                      </span>
                    </div>
                  )}
                  <div
                    className={cn(
                      'flex',
                      msg.sender === 'me' ? 'justify-end' : 'justify-start'
                    )}
                  >
                    <div
                      className={cn(
                        'max-w-[70%] px-4 py-2.5 text-[14px] leading-relaxed whitespace-pre-line',
                        msg.sender === 'me'
                          ? 'bg-[#6639CA] text-white rounded-2xl rounded-br-sm'
                          : 'bg-[#F0F0F0] text-gray-800 rounded-2xl rounded-bl-sm',
                        // Group consecutive same-sender messages
                        idx > 0 &&
                          currentMessages[idx - 1].sender === msg.sender &&
                          msg.sender === 'me' &&
                          'mt-1'
                      )}
                    >
                      {msg.text}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {/* Message input */}
            <div className="px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] border-t border-gray-100 shrink-0">
              <div className="flex items-center gap-3">
                <button className="w-9 h-9 shrink-0 flex items-center justify-center rounded-full border border-gray-200 text-gray-500 hover:bg-gray-50 transition-colors">
                  <Plus className="w-5 h-5" />
                </button>
                <input
                  type="text"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder="Message"
                  className="flex-1 py-2.5 px-4 bg-[#F8F8F8] rounded-2xl text-[14px] text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-300 transition-all"
                />
              </div>
            </div>
          </>
        ) : (
          /* Empty state */
          <div className="flex-1 flex flex-col items-center justify-center px-8 pb-16 md:pb-0">
            <ChatBubbleIllustration />
            <h3 className="text-[20px] font-semibold text-gray-900 mb-2">Start Conversation</h3>
            <p className="text-[13px] text-gray-500 text-center max-w-[240px] leading-relaxed">
              Choose from your existing conversations, or start a new one.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
