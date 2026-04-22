'use client';

import { Settings, ChevronDown, Search } from 'lucide-react';
import { useState } from 'react';
import Image from 'next/image';

export function ChatModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<'all' | 'completed'>('all');

  return (
    <div className="absolute right-4 md:right-[100px] bottom-32 w-[380px] max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-gray-200 flex flex-col overflow-hidden z-[100]">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-100 pb-3">
        <h3 className="font-semibold text-lg text-gray-900 ml-2">Chat</h3>
        <div className="flex items-center gap-1">
          <button className="p-2 hover:bg-gray-100 rounded-full text-gray-600 transition-colors">
            <Settings className="w-5 h-5" />
          </button>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full text-gray-600 transition-colors">
            <ChevronDown className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="p-4 py-3">
        <div className="relative">
          <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-gray-400" />
          </div>
          <input
            type="text"
            className="w-full pl-9 pr-4 py-2.5 bg-[#F8F8F8] rounded-xl focus:outline-none focus:ring-1 focus:ring-gray-300 text-sm text-gray-800 placeholder:text-gray-400 transition-all"
            placeholder="Search"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="px-4 py-2 flex items-center gap-2">
        <button
          onClick={() => setTab('all')}
          className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors ${
            tab === 'all' ? 'bg-black text-white' : 'bg-transparent text-gray-600 border border-gray-300 hover:bg-gray-50'
          }`}
        >
          All
        </button>
        <button
          onClick={() => setTab('completed')}
          className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors ${
            tab === 'completed' ? 'bg-black text-white' : 'bg-transparent text-gray-600 border border-gray-300 hover:bg-gray-50'
          }`}
        >
          Completed
        </button>
      </div>

      {/* Empty State */}
      <div className="flex-1 flex flex-col items-center justify-center py-10 px-4 text-center">
        <div className="mb-4 relative w-24 h-24">
          <Image src="/empty-state.png" alt="Empty chat" fill className="object-contain" />
        </div>
        <p className="text-sm font-medium text-gray-600">Oops! Nothing here</p>
      </div>
    </div>
  );
}
