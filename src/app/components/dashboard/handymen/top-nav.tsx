'use client';

import Image from 'next/image';
import { Bell, Search, Pencil } from 'lucide-react';

export function TopNav() {
  return (
    <header className="flex justify-between px-4 md:px-[83px] py-4 bg-[#DCDCDC] md:bg-transparent border-b border-gray-200">
      {/* Mobile Logo */}
      <div className="md:hidden flex items-center">
        <Image src="/F_logo.svg" alt="Fetchit logo" width={32} height={32} />
      </div>

      {/* Desktop Search Bar */}
      <div className="hidden md:flex flex-1 max-w-2xl">
        <div className="relative w-full">
          {/* <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
            <Search className="h-5 w-5 text-gray-400" />
          </div> */}
          <input
            type="text"
            className="w-full md:h-[84px] pl-12 pr-4 py-3 bg-[#f3f4f6] border border-gray-100 rounded-full focus:outline-none focus:ring-2 focus:ring-[#6639CA] text-sm"
            placeholder="Search personal shoppers to run errands..."
          />
        </div>
      </div>

      {/* Right Icons */}
      <div className="flex items-center gap-4 ml-auto">
        <button className="flex items-center justify-center relative p-2 text-gray-600 hover:bg-gray-100 rounded-full transition-colors border border-gray-200 md:h-[60px] md:w-[60px]">
          <Bell className="h-6 w-6" />
          <span className="absolute top-2 right-2.5 w-2 h-2 bg-[#FFB020] rounded-full drop-shadow"></span>
        </button>
        <button className="flex items-center justify-center p-2 text-gray-600 hover:bg-gray-100 rounded-full transition-colors border border-gray-200 md:h-[60px] md:w-[60px]">
          <Pencil className="h-6 w-6" />
        </button>
        <div className="md:h-[60px]  md:w-[60px] h-10 w-10 flex items-center justify-center bg-purple-100 rounded-full overflow-hidden border-2 border-transparent hover:border-[#6639CA] cursor-pointer transition-colors shrink-0">
          <Image src="/avatar-placeholder.png" alt="Profile" width={40} height={40} className="object-cover" />
        </div>
      </div>
    </header>
  );
}
