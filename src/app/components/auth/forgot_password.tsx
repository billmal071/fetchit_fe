'use client';

import type React from 'react';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Mail, Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const passwordsMatch = newPassword && confirmPassword && newPassword === confirmPassword;
  const isFormValid = email && passwordsMatch;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setIsLoading(false);
    router.push('/otp_verification?type=password&email=' + encodeURIComponent(email));
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2 md:mb-8">
        <h1 className="text-card-foreground text-xl font-semibold md:mb-4">Forgot password?</h1>
        <p className="text-muted-foreground text-sm">
          Please enter your email address, we will send you an instruction. 
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 md:mb-12">
        <div className="space-y-2 md:mb-8">
          <Label htmlFor="email" className="text-black text-sm">
            Email Address
          </Label>
          <div className="relative">
            <Input
              id="email"
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="border-border h-11 pr-10"
            />
            <Mail className="text-muted-foreground absolute top-1/2 right-3 h-5 w-5 -translate-y-1/2" />
          </div>
        </div>

        <div className="space-y-2 md:mb-8">
          <Label htmlFor="newPassword" className="text-black text-sm">
            New Password
          </Label>
          <div className="relative">
            <Input
              id="newPassword"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter new password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              className="border-border h-11 pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute top-1/2 right-3 -translate-y-1/2"
            >
              {showPassword ? (
                <EyeOff className="text-muted-foreground h-5 w-5" />
              ) : (
                <Eye className="text-muted-foreground h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        <div className="space-y-2 md:mb-8">
          <Label htmlFor="confirmPassword" className="text-black text-sm">
            Confirm Password
          </Label>
          <div className="relative">
            <Input
              id="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              placeholder="Confirm password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              className="border-border h-11 pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute top-1/2 right-3 -translate-y-1/2"
            >
              {showPassword ? (
                <EyeOff className="text-muted-foreground h-5 w-5" />
              ) : (
                <Eye className="text-muted-foreground h-5 w-5" />
              )}
            </button>
          </div>
          {confirmPassword && !passwordsMatch && (
            <p className="text-red-500 text-xs">Passwords do not match</p>
          )}
        </div>

        <Button
          type="submit"
          className="bg-primary hover:bg-primary/90 h-11 w-full"
          disabled={isLoading || !isFormValid}
        >
          {isLoading ? 'Sending...' : 'Reset my Passsword'}
        </Button>
      </form>
      <div className="border-b border-[#E5E5E5]"></div>
  
        <Link href="/login" className="text-black font-medium underline flex justify-center items-center">
          Back to login
        </Link>
     
    </div>
  );
}
