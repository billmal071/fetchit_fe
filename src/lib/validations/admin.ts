import { z } from 'zod';
import { loginSchema } from './auth';

/** Why an admin did something. `max` is the API's limit, where it has one. */
export const reasonSchema = (max = Infinity) =>
  z.string().trim().min(1, 'Write a reason').max(max, `Keep this under ${max} characters`);

export const teamMemberSchema = z.object({
  email: z
    .string()
    .trim()
    .max(255)
    .refine((email) => loginSchema.shape.email.safeParse(email).success, {
      message: 'Enter the email of their Fetchit account',
    }),
  adminRole: z.enum(['SUPER_ADMIN', 'OPERATIONS', 'SUPPORT', 'VIEWER']),
});

const MAX_FEE = 1_000_000;
const FEE_MESSAGE = `Enter a whole number up to ${MAX_FEE.toLocaleString('en-NG')}`;
const optionalText = (max: number) =>
  z.string().trim().max(max, `Keep this under ${max} characters`).optional();

/** The catalogue form. Each list uses only some of the optional fields. */
export const catalogueItemSchema = z.object({
  name: z
    .string()
    .trim()
    .max(100, 'Keep this under 100 characters')
    .regex(/[a-z0-9]/i, 'Enter a name'),
  description: optionalText(1000),
  icon: optionalText(100),
  city: optionalText(100),
  state: optionalText(100),
  fee: z
    .string()
    .trim()
    .refine((fee) => fee === '' || (/^\d+$/.test(fee) && Number(fee) <= MAX_FEE), FEE_MESSAGE)
    .optional(),
});

export type CatalogueFormValues = z.input<typeof catalogueItemSchema>;
