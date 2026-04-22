'use client';

import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Bell, Search, Pencil, User, LogOut } from 'lucide-react';
import { authService } from '@/lib/auth';
import { toast } from 'sonner';

export function TopNav() {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // Always remove tokens and redirect even if backend logout fails
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      toast.success('Logged out successfully');
      router.push('/login');
    }
  };

  return (
    <header className="flex justify-between px-4 md:px-[83px] py-4 bg-[#DCDCDC] md:bg-transparent border-b border-gray-200">
      {/* Mobile Logo */}
      <div className="md:hidden flex items-center">
        <Image src="/F_logo.svg" alt="Fetchit logo" width={32} height={32} />
      </div>

      {/* Desktop Search Bar */}
      <div className="hidden md:flex flex-1 max-w-2xl">
        <div className="relative w-full">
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
        
        {/* Profile Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <div 
            className="md:h-[60px] md:w-[60px] h-10 w-10 flex items-center justify-center bg-purple-100 rounded-full overflow-hidden border-2 border-transparent hover:border-[#6639CA] cursor-pointer transition-colors shrink-0"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
          >
            <Image src="/avatar-placeholder.png" alt="Profile" width={40} height={40} className="object-cover" />
          </div>

          {isDropdownOpen && (
            <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-2 z-50">
              <button 
                onClick={() => {
                  setIsDropdownOpen(false);
                  router.push('/handymen/profile');
                }}
                className="w-full text-left px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 hover:text-[#6639CA] transition-colors flex items-center gap-2"
              >
                <User className="h-4 w-4" />
                Profile
              </button>
              <div className="h-px bg-gray-100 my-1"></div>
              <button 
                onClick={handleLogout}
                className="w-full text-left px-4 py-3 text-sm text-red-600 hover:bg-red-50 transition-colors flex items-center gap-2"
              >
                <LogOut className="h-4 w-4" />
                Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
