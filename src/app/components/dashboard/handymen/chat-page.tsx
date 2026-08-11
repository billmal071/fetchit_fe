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
      <div className="w-11 h-11 rounded-full bg-surface-muted animate-pulse shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="h-3.5 bg-surface-muted rounded-full animate-pulse mb-2 w-3/4" />
        <div className="h-3 bg-surface-muted rounded-full animate-pulse w-full" />
      </div>
      <div className="h-3 bg-surface-muted rounded-full animate-pulse w-8 shrink-0" />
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
        checked ? 'bg-brand' : 'bg-surface-muted'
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
      <div className="absolute inset-2 bg-surface-muted rounded-full" />
      {/* Yellow bubble bottom-left */}
      <div className="absolute bottom-3 left-1 w-16 h-11 bg-amber-400 rounded-2xl rounded-bl-none flex items-center justify-center gap-1.5 shadow-md z-10">
        <div className="w-2 h-2 rounded-full bg-amber-700 opacity-80" />
        <div className="w-2 h-2 rounded-full bg-amber-700 opacity-80" />
        <div className="w-2 h-2 rounded-full bg-amber-700 opacity-80" />
      </div>
      {/* Purple bubble top-right */}
      <div className="absolute top-3 right-1 w-14 h-10 bg-brand rounded-2xl rounded-tr-none flex items-center justify-center gap-1 shadow-md z-10">
        <div className="w-1.5 h-1.5 rounded-full bg-brand/25 opacity-90" />
        <div className="w-1.5 h-1.5 rounded-full bg-brand/25 opacity-90" />
        <div className="w-1.5 h-1.5 rounded-full bg-brand/25 opacity-90" />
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
    <div className="flex h-full overflow-hidden bg-surface">
      {/* ── LEFT PANEL: Conversation list ── */}
      <div
        className={cn(
          'flex flex-col border-r border-hairline bg-surface',
          'w-full md:w-[600px] md:flex shrink-0',
          showMobileConversation ? 'hidden' : 'flex'
        )}
      >
        {/* Header — design node 3312:466: 50px row, back arrow + 30px title on
            the left, a bordered 50px settings disc on the right. */}
        <div className="flex shrink-0 flex-col gap-4 px-4 pt-4 md:gap-[30px] md:px-[17px] md:pt-[80px]">
          <div className="flex h-[50px] items-center justify-between">
            <div className="flex items-center gap-1 md:gap-[10px]">
              <button
                onClick={() => router.push('/handymen')}
                className="rounded-full p-1.5 text-body transition-colors hover:bg-surface-muted"
                aria-label="Back"
              >
                <ChevronLeft className="h-5 w-5 md:h-10 md:w-10" />
              </button>
              <h2 className="font-heading text-[18px] font-medium text-strong md:text-[30px] md:leading-[50px]">
                Chat
              </h2>
            </div>
            <button
              className="flex h-10 w-10 items-center justify-center rounded-full border border-hairline bg-surface-raised text-strong transition-colors hover:bg-surface-muted md:h-[50px] md:w-[50px]"
              aria-label="Chat settings"
            >
              <Settings className="h-5 w-5 md:h-[30px] md:w-[30px]" strokeWidth={1.5} />
            </button>
          </div>

          {/* Search — the placeholder sits centred in the pill (node 3312:477),
              so it is drawn as an overlay rather than a native placeholder. */}
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search conversations"
              className="h-[48px] w-full rounded-full border border-hairline bg-surface-subtle px-4 text-center text-sm text-strong transition-all focus:outline-none focus:ring-1 focus:ring-hairline md:h-[63px] md:text-[15.674px]"
            />
            {!searchQuery && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-[3.918px] text-subtle">
                <Search className="h-4 w-4 md:h-[18.8px] md:w-[18.8px]" />
                <span className="font-ui text-sm md:text-[15.674px]">Search</span>
              </div>
            )}
          </div>
        </div>

        {/* Conversation list */}
        <div className="min-h-0 flex-1 overflow-y-auto pb-16 md:mt-[34px] md:px-[17px] md:pb-0">
          {isLoading ? (
            <>
              <SkeletonChatItem />
              <SkeletonChatItem />
              <SkeletonChatItem />
              <SkeletonChatItem />
            </>
          ) : filteredConversations.length === 0 ? (
            <p className="text-center text-sm text-subtle py-8 px-4">No conversations found</p>
          ) : (
            filteredConversations.map((conv) => (
              <div
                key={conv.id}
                onClick={() => handleSelectConversation(conv)}
                className={cn(
                  'flex cursor-pointer items-center gap-3 border-b border-hairline px-4 py-3 transition-colors last:border-b-0 hover:bg-surface-subtle active:bg-surface-muted',
                  'md:gap-[17.55px] md:rounded-xl md:px-2 md:py-[11px]',
                  activeConversation?.id === conv.id && 'bg-surface-subtle'
                )}
              >
                <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full md:h-[70px] md:w-[70px]">
                  <Image
                    src={conv.user.avatar}
                    alt={conv.user.name}
                    fill
                    className="object-cover"
                    sizes="(min-width: 768px) 70px, 44px"
                  />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 md:gap-[13.163px]">
                  <span className="truncate font-heading text-[14px] leading-tight font-medium text-strong md:text-[26.326px]">
                    {conv.user.name}
                  </span>
                  <p className="truncate font-ui text-[12px] leading-tight text-body md:text-[13.163px]">
                    {conv.lastMessage}
                  </p>
                </div>
                {/* Vertically centred against the whole row, per node 3312:494. */}
                <span className="shrink-0 self-center font-ui text-[11px] font-medium text-subtle md:text-[13.163px]">
                  {conv.timestamp}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* ── RIGHT PANEL: Conversation view or empty state ── */}
      <div
        className={cn(
          'flex-1 flex flex-col h-full min-w-0 bg-surface',
          showMobileConversation ? 'flex' : 'hidden md:flex'
        )}
      >
        {activeConversation ? (
          <>
            {/* Conversation header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-hairline shrink-0">
              <div className="flex items-center gap-2.5">
                {/* Mobile back button */}
                <button
                  onClick={handleBackToList}
                  className="md:hidden p-1.5 -ml-1 rounded-full hover:bg-surface-muted transition-colors text-body"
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
                <span className="font-semibold text-[15px] text-strong">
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
                        : 'bg-surface-muted text-body hover:bg-brand/10'
                    )}
                  >
                    <Settings className="w-[18px] h-[18px]" />
                  </button>

                  {/* Settings dropdown */}
                  {showSettings && (
                    <div className="absolute right-0 top-[calc(100%+8px)] w-60 bg-surface-raised rounded-2xl shadow-[0_4px_24px_rgba(0,0,0,0.12)] border border-hairline py-2 z-50">
                      <h4 className="px-4 pt-2 pb-3 font-semibold text-[15px] text-strong border-b border-hairline">
                        Settings
                      </h4>
                      <div className="px-4 py-3 flex items-center justify-between">
                        <span className="text-[14px] text-body">Active Status</span>
                        <Toggle checked={activeStatus} onChange={() => setActiveStatus((v) => !v)} />
                      </div>
                      <div className="px-4 py-3 flex items-center justify-between">
                        <span className="text-[14px] text-body leading-tight pr-4">
                          Accept New Chat Requests
                        </span>
                        <Toggle checked={acceptRequests} onChange={() => setAcceptRequests((v) => !v)} />
                      </div>
                      <div className="px-4 py-3 flex items-center justify-between hover:bg-surface-subtle cursor-pointer rounded-lg mx-1 transition-colors">
                        <span className="text-[14px] text-body">Blocked Users</span>
                        <span className="min-w-[20px] h-5 flex items-center justify-center bg-destructive text-white text-[11px] font-semibold rounded-full px-1.5">
                          1
                        </span>
                      </div>
                      <div className="px-4 py-3 hover:bg-surface-subtle cursor-pointer rounded-lg mx-1 transition-colors">
                        <span className="text-[14px] text-body">Report</span>
                      </div>
                    </div>
                  )}
                </div>

                <button className="w-9 h-9 flex items-center justify-center rounded-full bg-surface-muted text-body hover:bg-brand/10 transition-colors ml-1">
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
                      <span className="text-[12px] text-subtle bg-surface-muted px-3 py-1 rounded-full">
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
                          ? 'bg-brand text-white rounded-2xl rounded-br-sm'
                          : 'bg-surface-muted text-strong rounded-2xl rounded-bl-sm',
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
            <div className="px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] border-t border-hairline shrink-0">
              <div className="flex items-center gap-3">
                <button className="w-9 h-9 shrink-0 flex items-center justify-center rounded-full border border-hairline text-subtle hover:bg-surface-subtle transition-colors">
                  <Plus className="w-5 h-5" />
                </button>
                <input
                  type="text"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder="Message"
                  className="flex-1 py-2.5 px-4 bg-surface-subtle rounded-2xl text-[14px] text-strong placeholder:text-subtle focus:outline-none focus:ring-1 focus:ring-hairline transition-all"
                />
              </div>
            </div>
          </>
        ) : (
          /* Empty state */
          <div className="flex-1 flex flex-col items-center justify-center px-8 pb-16 md:pb-0">
            <ChatBubbleIllustration />
            <h3 className="text-[20px] font-semibold text-strong mb-2">Start Conversation</h3>
            <p className="text-[13px] text-subtle text-center max-w-[240px] leading-relaxed">
              Choose from your existing conversations, or start a new one.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
