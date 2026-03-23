'use client';

import { Settings, ChevronDown, Search } from 'lucide-react';
import { useState } from 'react';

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
          <svg className="w-full h-full" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="100" cy="100" r="85" fill="white" stroke="#6639CA" strokeWidth="12" />
            
            {/* Eyes */}
            <path d="M75 95 Q85 105 95 95" stroke="#6639CA" strokeWidth="4" strokeLinecap="round" fill="none" />
            <path d="M105 95 Q115 105 125 95" stroke="#6639CA" strokeWidth="4" strokeLinecap="round" fill="none" />
            
            {/* Mouth */}
            <circle cx="100" cy="120" r="4" fill="#6639CA" />

            {/* Handle */}
            <path d="M145 145 L180 180" stroke="#6639CA" strokeWidth="20" strokeLinecap="round" />
            
            {/* Shapes */}
            <circle cx="160" cy="40" r="4" fill="#FFB020" />
            <path d="M30 40 L40 50 L30 60 Z" fill="#FFB020" />
            <circle cx="40" cy="160" r="5" fill="#3FCC74" />
            <circle cx="70" cy="170" r="3" fill="#6639CA" />
            <circle cx="180" cy="100" r="4" stroke="#e01a4f" strokeWidth="2" fill="none" />
          </svg>
        </div>
        <p className="text-sm font-medium text-gray-600">Oops! Nothing here</p>
      </div>
    </div>
  );
}
