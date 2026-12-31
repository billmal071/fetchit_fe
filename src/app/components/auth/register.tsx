'use client';

import type React from 'react';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, User, Mail, Phone, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import GoogleSignIn from './google_signin';
import { registerSchema, type RegisterFormData } from '@/lib/validations/auth';
import { authService } from '@/lib/auth';
import { setTokens } from '@/lib/api-client';
import { ApiError } from '@/lib/api-client';
import { checkPasswordRequirements, getPasswordStrength } from '@/lib/utils/password-strength';
import { normalizePhoneNumber } from '@/lib/utils/phone';

export default function SignUpPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    mode: 'onChange',
  });

  const password = watch('password', '');
  const passwordRequirements = checkPasswordRequirements(password);
  const passwordStrength = getPasswordStrength(password);

  const onSubmit = async (data: RegisterFormData) => {
    setError(null);
    setIsLoading(true);

    try {
      const normalizedData = {
        ...data,
        phone: normalizePhoneNumber(data.phone),
      };
      const response = await authService.register(normalizedData);
      if (response.tokens.accessToken) {
        setTokens(response.tokens.accessToken, response.tokens.refreshToken);
      }
      router.push(`/email_verification?type=signup&email=${encodeURIComponent(data.email)}`);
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

  const getStrengthColor = () => {
    if (passwordStrength === 'weak') return 'bg-destructive';
    if (passwordStrength === 'medium') return 'bg-yellow-500';
    return 'bg-green-500';
  };

  return (
    <div className="mt-8 space-y-5">
      <h1 className="text-card-foreground text-xl font-semibold">Create Account</h1>

      <GoogleSignIn
        mode="signup"
        disabled={isLoading}
        isLoading={isLoading}
        onClick={handleGoogleSignIn}
      />

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <div className="border-border w-full border-t" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="bg-card text-muted-foreground px-3">Or sign up with</span>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {error && (
          <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
        )}

        <div className="space-y-2">
          <Label htmlFor="username" className="text-strong text-sm">
            Username
          </Label>
          <div className="relative">
            <Input
              id="username"
              placeholder="@david"
              {...register('username')}
              className={`border-border h-11 pr-10 ${errors.username ? 'border-destructive' : ''}`}
            />
            <User className="text-muted-foreground absolute top-1/2 right-3 h-5 w-5 -translate-y-1/2" />
          </div>
          {errors.username && (
            <p className="text-sm text-destructive">{errors.username.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="email" className="text-strong text-sm">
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
          <Label htmlFor="phone" className="text-strong text-sm">
            Phone Number
          </Label>
          <div className="relative">
            <Input
              id="phone"
              type="tel"
              placeholder="08135987576 or +2348135987576"
              {...register('phone')}
              className={`border-border h-11 pr-10 ${errors.phone ? 'border-destructive' : ''}`}
            />
            <Phone className="text-muted-foreground absolute top-1/2 right-3 h-5 w-5 -translate-y-1/2" />
          </div>
          {errors.phone && <p className="text-sm text-destructive">{errors.phone.message}</p>}
        </div>

        <div className="mb-8 space-y-2">
          <Label htmlFor="password" className="text-strong text-sm">
            Password
          </Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Create password"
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

          {password && (
            <div className="mt-3 space-y-2 rounded-md bg-surface-subtle p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-body">Password Strength</span>
                <div className="flex items-center gap-2">
                  <div className="h-2 w-20 rounded-full bg-surface-muted">
                    <div
                      className={`h-2 rounded-full transition-all ${getStrengthColor()}`}
                      style={{
                        width:
                          passwordStrength === 'weak'
                            ? '33%'
                            : passwordStrength === 'medium'
                              ? '66%'
                              : '100%',
                      }}
                    />
                  </div>
                  <span className="text-xs capitalize text-body">{passwordStrength}</span>
                </div>
              </div>
              <div className="space-y-1.5">
                {passwordRequirements.map((requirement, index) => (
                  <div key={index} className="flex items-center gap-2">
                    {requirement.met ? (
                      <Check className="h-4 w-4 text-green-600" />
                    ) : (
                      <X className="h-4 w-4 text-subtle" />
                    )}
                    <span
                      className={`text-xs ${
                        requirement.met ? 'text-green-600' : 'text-subtle'
                      }`}
                    >
                      {requirement.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <Button
          type="submit"
          className="bg-primary hover:bg-primary/90 h-11 w-full"
          disabled={isLoading}
        >
          {isLoading ? 'Creating Account...' : 'Create Account'}
        </Button>
      </form>

      <p className="text-sm text-strong md:mb-6">
        Already have an account?{' '}
        <Link href="/login" className="text-brand font-medium underline underline-offset-2">
          Sign in
        </Link>
      </p>
      <div className="border-b border-hairline"></div>
      <p className="text-muted-foreground text-xs">
        By clicking Signup, you agree to our{' '}
        <Link href="#" className="text-strong hover:underline">
          Terms of Service
        </Link>{' '}
        and{' '}
        <Link href="#" className="text-strong hover:underline">
          Privacy Policy
        </Link>
      </p>
    </div>
  );
}
