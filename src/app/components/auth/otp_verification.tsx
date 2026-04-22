'use client';

import type React from 'react';
import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SuccessModal } from '../success_modal';
// import { OtpInput } from './otp_input';

function OtpVerificationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const type = searchParams.get('type') || 'signup';
  const email = searchParams.get('email') || 'your email';
  const [isLoading, setIsLoading] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMismatch, setPasswordMismatch] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (type === 'password' && !otpVerified) {
      // First step: Verify OTP
      if (otp.length !== 6) return;
      setIsLoading(true);
      await new Promise((resolve) => setTimeout(resolve, 1000));
      setIsLoading(false);
      setOtpVerified(true);
      return;
    }

    if (type === 'password' && otpVerified) {
      // Second step: Set new password
      if (newPassword !== confirmPassword) {
        setPasswordMismatch(true);
        return;
      }
      setPasswordMismatch(false);
      if (newPassword.length < 8) {
        alert('Password must be at least 8 characters');
        return;
      }
      setIsLoading(true);
      await new Promise((resolve) => setTimeout(resolve, 1000));
      setIsLoading(false);
      setShowSuccess(true);
      return;
    }

    // Signup flow
    if (otp.length !== 6) return;
    setIsLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setIsLoading(false);
    setShowSuccess(true);
  };

  const handleResend = async () => {
    await new Promise((resolve) => setTimeout(resolve, 500));
  };

  const handleContinue = () => {
    setShowSuccess(false);
    router.push('/login');
  };

  const getModalType = () => {
    return type === 'signup' ? 'account-created' : 'password-changed';
  };

  const getTitle = () => {
    if (type === 'signup') {
      return 'Verify your email';
    } else if (otpVerified) {
      return 'Enter new Password';
    } else {
      return 'Reset password?';
    }
  };

  const getDescription = () => {
    if (type === 'signup') {
      return "We've sent a verification code to your email. Enter it below to complete your account registration.";
    } else if (otpVerified) {
      return 'Create a new password to login to your account';
    } else {
      return 'Enter the code we sent to your email to reset your password.';
    }
  };

  const getButtonText = () => {
    if (type === 'password') {
      return otpVerified ? 'Reset Password' : 'Verify Code';
    }
    return type === 'signup' ? 'Verify' : 'Continue';
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2 md:mb-12">
        <h1 className="mb-4 text-xl font-semibold text-gray-900">{getTitle()}</h1>

        <p className="text-sm text-gray-500">
          {getDescription()} <span className="text-sm text-gray-500">{email}</span>
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* OTP Input - Show for signup or first step of password reset */}
        {!otpVerified && (
          <>
            {/* <OtpInput value={otp} onChange={setOtp} /> */}

            <Button
              type="submit"
              className="bg-primary hover:bg-primary/90 h-11 w-full text-white md:mt-12 md:mb-6"
              disabled={isLoading || otp.length !== 6}
            >
              {isLoading ? 'Verifying...' : getButtonText()}
            </Button>
          </>
        )}

        {/* Password Inputs - Show only for password reset after OTP verified */}
        {type === 'password' && otpVerified && (
          <>
            <div className="space-y-2">
              <Label htmlFor="newPassword" className="text-sm text-black">
                New Password
              </Label>
              <div className="relative">
                <Input
                  id="newPassword"
                  type={showNewPassword ? 'text' : 'password'}
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  className="border-border h-11 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute top-1/2 right-3 -translate-y-1/2"
                >
                  {showNewPassword ? (
                    <EyeOff className="text-muted-foreground h-5 w-5" />
                  ) : (
                    <Eye className="text-muted-foreground h-5 w-5" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword" className="text-sm text-black">
                Confirm Password
              </Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="Confirm password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setPasswordMismatch(false);
                  }}
                  required
                  className="border-border h-11 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute top-1/2 right-3 -translate-y-1/2"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="text-muted-foreground h-5 w-5" />
                  ) : (
                    <Eye className="text-muted-foreground h-5 w-5" />
                  )}
                </button>
              </div>
              {passwordMismatch && (
                <p className="text-sm text-red-500">Passwords do not match</p>
              )}
            </div>

            <Button
              type="submit"
              className="bg-primary hover:bg-primary/90 h-11 w-full text-white md:mt-12 md:mb-6"
              disabled={isLoading || !newPassword || !confirmPassword}
            >
              {isLoading ? 'Resetting...' : getButtonText()}
            </Button>
          </>
        )}
      </form>

      {!otpVerified && (
        <p className="text-center text-sm text-gray-600">
          Didn&apos;t receive the code?{' '}
          <button onClick={handleResend} className="font-medium text-[#FFD101] hover:underline">
            Resend
          </button>
        </p>
      )}

      <SuccessModal
        open={showSuccess}
        onOpenChange={setShowSuccess}
        type={getModalType()}
        onContinue={handleContinue}
      />
    </div>
  );
}

export default function OtpVerificationPage() {
  return (
    <Suspense fallback={<div className="flex h-40 items-center justify-center">Loading...</div>}>
      <OtpVerificationContent />
    </Suspense>
  );
}
