import { z } from 'zod';
import {
  PASSWORD_ALLOWED_CHARS_MESSAGE,
  PASSWORD_ALLOWED_CHARS_REGEX,
  PASSWORD_SPECIAL_MESSAGE,
  PASSWORD_SPECIAL_REGEX,
} from '@/lib/utils/password-strength';

export const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const registerSchema = z.object({
  username: z
    .string()
    .min(1, 'Username is required')
    .min(3, 'Username must be at least 3 characters')
    .max(30, 'Username must not exceed 30 characters')
    .regex(/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores'),
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Please enter a valid email address'),
  phone: z
    .string()
    .min(1, 'Phone number is required')
    .regex(/^(\+?[1-9]\d{1,14}|0\d{10})$/, 'Please enter a valid phone number'),
  password: z
    .string()
    .min(1, 'Password is required')
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number')
    .regex(PASSWORD_ALLOWED_CHARS_REGEX, PASSWORD_ALLOWED_CHARS_MESSAGE)
    .regex(PASSWORD_SPECIAL_REGEX, PASSWORD_SPECIAL_MESSAGE),
});

export const resetPasswordSchema = z
  .object({
    password: registerSchema.shape.password,
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type LoginFormData = z.infer<typeof loginSchema>;
export type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;
export type RegisterFormData = z.infer<typeof registerSchema>;

