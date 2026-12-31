'use client';

import type React from 'react';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import GoogleSignIn from '@/app/components/auth/google_signin';
import { loginSchema, type LoginFormData } from '@/lib/validations/auth';
import { authService } from '@/lib/auth';
import { setTokens } from '@/lib/api-client';
import { destinationAfterLogin } from '@/lib/onboarding';
import { useSessionCache } from '@/hooks/use-user';
import { ApiError } from '@/lib/api-client';

export default function LoginPage() {
  const router = useRouter();
  const session = useSessionCache();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set by the API client when a session ends (see endSession in api-client).
  const searchParams = useSearchParams();
  const notice = searchParams.get('suspended')
    ? 'This account is not active. Contact support for assistance.'
    : searchParams.get('expired')
      ? 'Your session has expired. Please sign in again.'
      : null;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    mode: 'onChange',
  });

  const onSubmit = async (data: LoginFormData) => {
    setError(null);
    setIsLoading(true);

    try {
      const response = await authService.login(data);
      if (response.tokens.accessToken) {
        // Writes localStorage and the proxy cookie together, with the
        // cookie expiring when the JWT does rather than on a fixed 24h timer.
        setTokens(response.tokens.accessToken, response.tokens.refreshToken);
      }
      // Forget any previous account's cached data before routing on this one.
      session.startSession(response.user);

      // An onboarded user goes straight to their dashboard; the role picker is
      // only for an account that has never chosen one. See lib/onboarding.ts.
      router.push(destinationAfterLogin(response.user));

    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('An unexpected error occurred. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // A full-page redirect, not a fetch: the API hands off to Google and comes
  // back to /auth/oauth-callback with the tokens.
  const handleGoogleSignIn = () => {
    window.location.assign(authService.googleSignInUrl());
  };

  return (
    <div className="mt-6 space-y-4">
      <h1 className="mb-6 text-xl font-bold text-strong sm:text-2xl">Welcome back!</h1>

      <GoogleSignIn
        mode="signin"
        disabled={isLoading}
        isLoading={isLoading}
        onClick={handleGoogleSignIn}
      />

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <div className="border-border w-full border-t" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="bg-card text-muted-foreground px-3">Or sign in with</span>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {(error ?? notice) && (
          <div role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
            {error ?? notice}
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="email" className="text-strong mb-2 text-sm">
            Email Address
          </Label>
          <div className="relative">
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              {...register('email')}
              className={`border-border h-11 pr-10 ${errors.email ? 'border-destructive' : ''}`}
            />
            <Mail className="text-muted-foreground absolute top-1/2 right-3 h-5 w-5 -translate-y-1/2" />
          </div>
          {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
        </div>

        <div className="space-y-2">
          <div className="mb-2 flex items-center justify-between">
            <Label htmlFor="password" className="text-strong text-sm">
              Password
            </Label>
          </div>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              {...register('password')}
              className={`border-border h-11 pr-10 ${errors.password ? 'border-destructive' : ''}`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="text-muted-foreground hover:text-foreground absolute top-1/2 right-3 -translate-y-1/2"
            >
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
          {errors.password && (
            <p className="text-sm text-destructive">{errors.password.message}</p>
          )}
        </div>

        <Button
          type="submit"
          className="bg-primary hover:bg-primary/90 h-11 w-full"
          disabled={isLoading}
        >
          {isLoading ? 'Signing in...' : 'Sign In'}
        </Button>
        <Link
          href="/forgot_password"
          className="text-primary flex items-end justify-end text-xs hover:underline"
        >
          Forgot password?
        </Link>
      </form>

      <p className="text-sm text-strong">
        Don&apos;t have an account?{' '}
        <Link href="/register" className="text-primary font-medium hover:underline">
          Sign up
        </Link>
      </p>
      <div className="border-b border-hairline"></div>
      <p className="text-muted-foreground text-xs">
        By clicking Sign in, you agree to our{' '}
        <Link href="#" className="text-primary hover:underline">
          Terms of Service
        </Link>{' '}
        and{' '}
        <Link href="#" className="text-primary hover:underline">
          Privacy Policy
        </Link>
      </p>
    </div>
  );
}
