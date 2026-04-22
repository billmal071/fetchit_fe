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
        localStorage.setItem('accessToken', response.tokens.accessToken);
        localStorage.setItem('refreshToken', response.tokens.refreshToken);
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

  const handleGoogleSignIn = () => {
  };

  const getStrengthColor = () => {
    if (passwordStrength === 'weak') return 'bg-red-500';
    if (passwordStrength === 'medium') return 'bg-yellow-500';
    return 'bg-green-500';
  };

  return (
    <div className="mt-8 space-y-5">
      <h1 className="text-card-foreground text-xl font-semibold">Create Account</h1>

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
          <span className="bg-card text-muted-foreground px-3">Or sign up with</span>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {error && (
          <div className="rounded-md bg-red-50 p-3 text-sm text-red-600">{error}</div>
        )}

        <div className="space-y-2">
          <Label htmlFor="username" className="text-black text-sm">
            Username
          </Label>
          <div className="relative">
            <Input
              id="username"
              placeholder="@david"
              {...register('username')}
              className={`border-border h-11 pr-10 ${errors.username ? 'border-red-500' : ''}`}
            />
            <User className="text-muted-foreground absolute top-1/2 right-3 h-5 w-5 -translate-y-1/2" />
          </div>
          {errors.username && (
            <p className="text-sm text-red-600">{errors.username.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="email" className="text-black text-sm">
            Email Address
          </Label>
          <div className="relative">
            <Input
              id="email"
              type="email"
              placeholder="davetalks4@gmail.com"
              {...register('email')}
              className={`border-border h-11 pr-10 ${errors.email ? 'border-red-500' : ''}`}
            />
            <Mail className="text-muted-foreground absolute top-1/2 right-3 h-5 w-5 -translate-y-1/2" />
          </div>
          {errors.email && <p className="text-sm text-red-600">{errors.email.message}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="phone" className="text-black text-sm">
            Phone Number
          </Label>
          <div className="relative">
            <Input
              id="phone"
              type="tel"
              placeholder="08135987576 or +2348135987576"
              {...register('phone')}
              className={`border-border h-11 pr-10 ${errors.phone ? 'border-red-500' : ''}`}
            />
            <Phone className="text-muted-foreground absolute top-1/2 right-3 h-5 w-5 -translate-y-1/2" />
          </div>
          {errors.phone && <p className="text-sm text-red-600">{errors.phone.message}</p>}
        </div>

        <div className="mb-8 space-y-2">
          <Label htmlFor="password" className="text-black text-sm">
            Password
          </Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Create password"
              {...register('password')}
              className={`border-border h-11 pr-10 ${errors.password ? 'border-red-500' : ''}`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="text-muted-foreground hover:text-foreground absolute top-1/2 right-3 -translate-y-1/2"
            >
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
          {errors.password && (
            <p className="text-sm text-red-600">{errors.password.message}</p>
          )}

          {password && (
            <div className="mt-3 space-y-2 rounded-md bg-gray-50 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-gray-700">Password Strength</span>
                <div className="flex items-center gap-2">
                  <div className="h-2 w-20 rounded-full bg-gray-200">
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
                  <span className="text-xs capitalize text-gray-600">{passwordStrength}</span>
                </div>
              </div>
              <div className="space-y-1.5">
                {passwordRequirements.map((requirement, index) => (
                  <div key={index} className="flex items-center gap-2">
                    {requirement.met ? (
                      <Check className="h-4 w-4 text-green-600" />
                    ) : (
                      <X className="h-4 w-4 text-gray-400" />
                    )}
                    <span
                      className={`text-xs ${
                        requirement.met ? 'text-green-600' : 'text-gray-500'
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

      <p className="text-sm text-black md:mb-12">
        Already have an account?{' '}
        <Link href="/login" className="text-[#FFD101] font-medium hover:underline">
          Sign in
        </Link>
      </p>
      <div className="border-b border-[#E5E5E5]"></div>
      <p className="text-muted-foreground text-xs">
        By clicking Signup, you agree to our{' '}
        <Link href="#" className="text-black hover:underline">
          Terms of Service
        </Link>{' '}
        and{' '}
        <Link href="#" className="text-black hover:underline">
          Privacy Policy
        </Link>
      </p>
    </div>
  );
}
