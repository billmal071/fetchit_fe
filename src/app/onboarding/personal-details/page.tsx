'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { User, Phone, ChevronDown, Home, Camera, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { handymanService } from '@/lib/handyman';

const DRAFT_KEY = 'handyman_onboarding_draft';

function PersonalDetailsForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const type = searchParams.get('type') || 'handyman';
  
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Form State
  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    location: '',
    address: '',
    nin: '',
    serviceType: '',
    priceSetting: '',
    availability: [] as string[],
    agreedToTerms: false,
  });

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [certFileName, setCertFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const certInputRef = useRef<HTMLInputElement>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load from local storage on mount
  useEffect(() => {
    const saved = localStorage.getItem(DRAFT_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.formData) setFormData(parsed.formData);
        if (parsed.currentStep) setCurrentStep(parsed.currentStep);
        if (parsed.imagePreview) setImagePreview(parsed.imagePreview);
        if (parsed.certFileName) setCertFileName(parsed.certFileName);
      } catch (e) {
        console.error("Failed to parse draft", e);
      }
    }
    setIsLoaded(true);
  }, []);

  // Save to local storage on change
  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem(DRAFT_KEY, JSON.stringify({
      formData, currentStep, imagePreview, certFileName
    }));
  }, [formData, currentStep, imagePreview, certFileName, isLoaded]);

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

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

  const handleCertChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCertFileName(file.name);
    }
  };

  const toggleDay = (day: string) => {
    setFormData(prev => ({
      ...prev,
      availability: prev.availability.includes(day)
        ? prev.availability.filter(d => d !== day)
        : [...prev.availability, day]
    }));
  };

  const proceedToDashboard = () => {
    if (type === 'shopper') {
      router.push('/personal-shopper');
    } else {
      router.push('/handymen');
    }
  };

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentStep < 3) {
      setCurrentStep(prev => prev + 1);
      window.scrollTo(0, 0);
    } else {
      handleSubmit();
    }
  };

  const handleSubmit = async () => {
    if (!formData.agreedToTerms) {
      toast.error('You must agree to the Terms & Conditions');
      return;
    }

    setIsSubmitting(true);
    try {
      // Trigger document submission (backend reviews the already-stored profile)
      await handymanService.submitDocuments();

      toast.success('Documents submitted successfully!');
      
      // Set to pending validation
      localStorage.setItem('handyman_verification_status', 'pending');
      localStorage.removeItem(DRAFT_KEY);
      
      setTimeout(() => {
        proceedToDashboard();
      }, 1500);
    } catch (err: any) {
      toast.error(err.message || 'Failed to submit documents. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSkip = () => {
    toast.info('Draft saved. Setup skipped for now.');
    proceedToDashboard();
  };

  if (!isLoaded) return null;

  const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  return (
    <div className="min-h-screen bg-white flex flex-col">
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
      <main className="flex-1 max-w-4xl w-full mx-auto p-6 md:p-10 my-8">
        
        {/* Progress bar tabs */}
        <div className="flex gap-4 mb-10 w-full max-w-2xl">
          <div className={`h-1.5 flex-1 rounded-full ${currentStep >= 1 ? 'bg-purple-600' : 'bg-gray-200'}`} />
          <div className={`h-1.5 flex-1 rounded-full ${currentStep >= 2 ? 'bg-purple-600' : 'bg-gray-200'}`} />
          <div className={`h-1.5 flex-1 rounded-full ${currentStep >= 3 ? 'bg-purple-600' : 'bg-gray-200'}`} />
        </div>

        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Step {currentStep} - {
              currentStep === 1 ? 'Personal Details' : 
              currentStep === 2 ? 'Verification & Proof' : 
              'Services & Pricing'
            }
          </h1>
          <p className="text-gray-500 text-sm">
            {currentStep === 1 ? 'Set your profile' :
             currentStep === 2 ? 'Verify your identity' : 
             'Set your service details'}
          </p>
        </div>

        <form onSubmit={handleNextStep} className="space-y-8 max-w-2xl">
          {/* STEP 1 */}
          {currentStep === 1 && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                <div className="space-y-2">
                  <Label htmlFor="fullName" className="text-sm font-medium text-gray-700">Full Name</Label>
                  <div className="relative">
                    <Input id="fullName" value={formData.fullName} onChange={e => handleInputChange('fullName', e.target.value)} required />
                    <User className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone" className="text-sm font-medium text-gray-700">Phone Number</Label>
                  <div className="relative">
                    <Input id="phone" type="tel" value={formData.phone} onChange={e => handleInputChange('phone', e.target.value)} required />
                    <Phone className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="location" className="text-sm font-medium text-gray-700">Set Your Location</Label>
                  <div className="relative">
                    <select id="location" value={formData.location} onChange={e => handleInputChange('location', e.target.value)} required className="w-full pl-4 pr-10 h-10 bg-white rounded-md border border-input focus:outline-none focus:ring-2 focus:ring-ring text-sm h-10">
                      <option value="" disabled>Select State</option>
                      <option value="lagos">Lagos State</option>
                      <option value="ogun">Ogun State</option>
                      <option value="abuja">Abuja (FCT)</option>
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="address" className="text-sm font-medium text-gray-700">Home Address</Label>
                  <div className="relative">
                    <Input id="address" value={formData.address} onChange={e => handleInputChange('address', e.target.value)} required />
                    <Home className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  </div>
                  <p className="text-[10px] text-red-500">This is for admin records only*</p>
                </div>
              </div>

              <div className="flex items-center mt-6">
                <div className="relative w-24 h-24 rounded-full border-2 border-dashed border-gray-300 flex items-center justify-center bg-gray-50 cursor-pointer overflow-hidden group hover:border-purple-400 transition-colors" onClick={handleImageClick}>
                  {imagePreview ? (
                    <img src={imagePreview} alt="Profile Preview" className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-gray-400 group-hover:text-purple-500 transition-colors">
                      <User className="w-10 h-10" />
                    </div>
                  )}
                  <div className="absolute right-0 bottom-0 bg-white rounded-full p-1 border border-gray-200 shadow-sm translate-x-1/4 translate-y-1/4">
                    <div className="bg-gray-100 rounded-full p-1"><Camera className="w-4 h-4 text-gray-600" /></div>
                  </div>
                </div>
                <input type="file" ref={fileInputRef} onChange={handleImageChange} accept="image/*" className="hidden" />
                <div className="ml-6">
                  <h3 className="text-sm font-medium text-gray-900 mb-1">Upload profile picture</h3>
                  <p className="text-xs text-red-500">Use a clear face photo. This helps customers trust you.</p>
                </div>
              </div>
            </>
          )}

          {/* STEP 2 */}
          {currentStep === 2 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
              <div className="space-y-2">
                <Label htmlFor="nin" className="text-sm font-medium text-gray-700">National Identity Number (NIN)</Label>
                <Input id="nin" placeholder="e.g 0432444444" value={formData.nin} onChange={e => handleInputChange('nin', e.target.value)} required />
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Upload Certificate or Proof of Work</Label>
                <div className="relative w-full">
                  <div onClick={() => certInputRef.current?.click()} className="flex items-center justify-center w-full h-10 px-4 transition bg-white border border-gray-300 border-dashed rounded-md appearance-none cursor-pointer hover:border-purple-400 focus:outline-none">
                    <span className="flex items-center space-x-2">
                      <Upload className="w-4 h-4 text-gray-600" />
                      <span className="font-medium text-gray-600 text-sm">
                        {certFileName ? certFileName : 'Upload'}
                      </span>
                    </span>
                  </div>
                  <input type="file" ref={certInputRef} onChange={handleCertChange} className="hidden" accept=".pdf,image/*" />
                </div>
                <p className="text-[10px] text-red-500">e.g apprenticeship letter, training certificate, past job photo.</p>
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {currentStep === 3 && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                <div className="space-y-2">
                  <Label htmlFor="serviceType" className="text-sm font-medium text-gray-700">Select Service</Label>
                  <div className="relative">
                    <select id="serviceType" value={formData.serviceType} onChange={e => handleInputChange('serviceType', e.target.value)} required className="w-full pl-4 pr-10 h-10 bg-white rounded-md border border-input focus:outline-none focus:ring-2 focus:ring-ring text-sm text-gray-500">
                      <option value="" disabled>Select Service type</option>
                      <option value="plumbing">Plumbing</option>
                      <option value="electrical">Electrical</option>
                      <option value="cleaning">Cleaning</option>
                      <option value="carpentry">Carpentry</option>
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="priceSetting" className="text-sm font-medium text-gray-700">Price Setting</Label>
                  <div className="relative">
                    <select id="priceSetting" value={formData.priceSetting} onChange={e => handleInputChange('priceSetting', e.target.value)} required className="w-full pl-4 pr-10 h-10 bg-white rounded-md border border-input focus:outline-none focus:ring-2 focus:ring-ring text-sm text-gray-500">
                      <option value="" disabled>Select Price Setting</option>
                      <option value="job">Price Per Job</option>
                      <option value="hour">Price Per Hour</option>
                      <option value="negotiable">Negotiable</option>
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <Label className="text-sm font-medium text-gray-700">Availability Time</Label>
                <div className="flex flex-wrap gap-3">
                  {daysOfWeek.map(day => {
                    const isActive = formData.availability.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleDay(day)}
                        className={`px-4 py-1.5 rounded-full text-sm transition-colors ${isActive ? 'bg-purple-500 text-white' : 'bg-purple-200 text-purple-800 hover:bg-purple-300'}`}
                      >
                        {day}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="flex items-start space-x-2 pt-6">
                <input 
                  type="checkbox" 
                  id="terms" 
                  checked={formData.agreedToTerms}
                  onChange={e => handleInputChange('agreedToTerms', e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-purple-600"
                />
                <label htmlFor="terms" className="text-xs text-gray-700 leading-tight">
                  I understand that all information provided is accurate and I agree to Fetchit&apos;s <span className="text-purple-600">Terms & Conditions</span>.
                </label>
              </div>
            </div>
          )}

          <div className="pt-8 flex justify-between items-center">
            {currentStep > 1 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setCurrentStep(prev => prev - 1)}
                className="px-8 py-5 border-gray-300 text-gray-700 hover:bg-gray-50 rounded-md transition-colors"
              >
                Back
              </Button>
            ) : (
              <div />
            )}
            <Button 
              type="submit" 
              disabled={isSubmitting || (currentStep === 3 && !formData.agreedToTerms)}
              className="px-10 py-5 bg-purple-500 hover:bg-purple-600 text-white rounded-md transition-colors shadow-sm min-w-[140px]"
            >
              {isSubmitting ? 'Submitting...' : currentStep === 3 ? 'Submit' : 'Continue'}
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
