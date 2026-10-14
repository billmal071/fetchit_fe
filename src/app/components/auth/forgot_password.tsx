'use client';

import type React from 'react';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { authService } from '@/lib/auth';
import { ApiError } from '@/lib/api-client';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');

  const isFormValid = email;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await authService.forgotPassword(email.trim());
      router.push('/email_verification?type=password&email=' + encodeURIComponent(email.trim()));
    } catch (err) {
      // The API is throttled (3 requests a minute), so surface its message.
      toast.error(err instanceof ApiError ? err.message : 'Could not send the reset link. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2 md:mb-4">
        <h1 className="text-card-foreground text-xl font-semibold md:mb-4">Forgot password?</h1>
        <p className="text-muted-foreground text-sm">
          Please enter your email address, we will send you an instruction.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 md:mb-6">
        <div className="space-y-2 md:mb-4">
          <Label htmlFor="email" className="text-sm text-strong">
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

        <Button
          type="submit"
          className="bg-primary hover:bg-primary/90 h-11 w-full"
          disabled={isLoading || !isFormValid}
        >
          {isLoading ? 'Sending...' : 'Send reset link'}
        </Button>
      </form>
      <div className="border-b border-hairline"></div>

      <Link
        href="/login"
        className="flex items-center justify-center font-medium text-strong underline"
      >
        Back to login
      </Link>
    </div>
  );
}
