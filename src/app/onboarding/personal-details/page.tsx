'use client';

import { Suspense, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { User, Phone, ChevronDown, Home, Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';

function PersonalDetailsForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const type = searchParams.get('type') || 'handyman'; // 'handyman' or 'shopper'
  
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageClick = () => {
    fileInputRef.current?.click();
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Image must be less than 5MB');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const proceedToDashboard = () => {
    if (type === 'shopper') {
      router.push('/personal-shopper');
    } else {
      router.push('/handymen');
    }
  };

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    // Simulate saving profile
    toast.success('Profile details saved!');
    proceedToDashboard();
  };

  const handleSkip = () => {
    toast.info('Initial setup skipped.');
    proceedToDashboard();
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="w-full bg-white px-8 py-4 border-b border-gray-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 bg-black rounded items-center justify-center">
            <span className="text-white font-bold text-xl leading-none italic">f</span>
          </div>
          <span className="text-xl font-bold tracking-tight">Fetchit</span>
        </div>
        <Button 
          variant="outline" 
          onClick={handleSkip} 
          className="rounded-full px-6 text-purple-600 bg-purple-50 border-purple-100 hover:bg-purple-100"
        >
          Skip
        </Button>
      </header>

      {/* Main Form Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-6 md:p-10 my-8 bg-white rounded-3xl shadow-sm border border-gray-100">
        {/* Progress bar */}
        <div className="flex gap-2 mb-10">
          <div className="h-1.5 flex-1 bg-purple-600 rounded-full" />
          <div className="h-1.5 flex-1 bg-gray-200 rounded-full" />
          <div className="h-1.5 flex-1 bg-gray-200 rounded-full" />
        </div>

        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Step 1 - Personal Details</h1>
          <p className="text-gray-500 mt-1">Set up your profile</p>
        </div>

        <form onSubmit={handleContinue} className="space-y-8">
          {/* Grid Layout for Inputs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
            
            <div className="space-y-2">
              <Label htmlFor="fullName" className="text-sm font-medium text-gray-700">Full Name</Label>
              <div className="relative">
                <Input 
                  id="fullName"
                  placeholder="Tobiloba David" 
                  className="pl-4 pr-10 h-12 bg-white rounded-lg border-gray-200 focus-visible:ring-purple-500" 
                  required
                />
                <User className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone" className="text-sm font-medium text-gray-700">Phone Number</Label>
              <div className="relative">
                <Input 
                  id="phone"
                  type="tel"
                  placeholder="07080532578" 
                  className="pl-4 pr-10 h-12 bg-white rounded-lg border-gray-200 focus-visible:ring-purple-500" 
                  required
                />
                <Phone className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="location" className="text-sm font-medium text-gray-700">Set Your Location</Label>
              <div className="relative">
                <select 
                  id="location"
                  className="w-full pl-4 pr-10 h-12 bg-white rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-500 appearance-none text-gray-700"
                  required
                >
                  <option value="" disabled selected>Ogun State</option>
                  <option value="lagos">Lagos State</option>
                  <option value="ogun">Ogun State</option>
                  <option value="abuja">Abuja (FCT)</option>
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address" className="text-sm font-medium text-gray-700">Home Address</Label>
              <div className="relative mb-1">
                <Input 
                  id="address"
                  placeholder="Oke Ilewo, Ogun State" 
                  className="pl-4 pr-10 h-12 bg-white rounded-lg border-gray-200 focus-visible:ring-purple-500" 
                  required
                />
                <Home className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              </div>
              <p className="text-xs text-red-500">This is for admin records only*</p>
            </div>
            
          </div>

          {/* Profile Picture Upload */}
          <div className="flex items-center mt-6">
            <div 
              className="relative w-24 h-24 rounded-full border-2 border-dashed border-gray-300 flex items-center justify-center bg-gray-50 cursor-pointer overflow-hidden group hover:border-purple-400 transition-colors"
              onClick={handleImageClick}
            >
              {imagePreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={imagePreview} alt="Profile Preview" className="w-full h-full object-cover" />
              ) : (
                <div className="text-gray-400 group-hover:text-purple-500 transition-colors">
                  <User className="w-10 h-10" />
                </div>
              )}
              
              {/* Upload badge indicator */}
              <div className="absolute right-0 bottom-0 bg-white rounded-full p-1 border border-gray-200 shadow-sm translate-x-1/4 translate-y-1/4">
                <div className="bg-gray-100 rounded-full p-1">
                   <Camera className="w-4 h-4 text-gray-600" />
                </div>
              </div>
            </div>
            
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleImageChange} 
              accept="image/*" 
              className="hidden" 
            />
            
            <div className="ml-6">
              <h3 className="text-sm font-medium text-gray-900 mb-1">Upload profile picture</h3>
              <p className="text-xs text-red-500">Use a clear face photo. This helps customers trust you.</p>
            </div>
          </div>

          <div className="pt-8 flex justify-end">
            <Button 
              type="submit" 
              className="px-10 py-6 bg-purple-600 hover:bg-purple-700 text-white rounded-md text-lg transition-colors shadow-sm"
            >
              Continue
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}

export default function PersonalDetailsPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    }>
      <PersonalDetailsForm />
    </Suspense>
  );
}
