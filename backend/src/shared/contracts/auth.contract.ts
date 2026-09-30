import { z } from 'zod';

export const UserRoleSchema = z.enum(['CUSTOMER', 'STORE_STAFF', 'ADMIN']);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const RegisterUserSchema = z.object({
  email: z.string().email('Invalid email address').max(255),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});
export type RegisterUserInput = z.infer<typeof RegisterUserSchema>;

export const JwtPayloadSchema = z.object({
  sub: z.string().uuid(),
  role: UserRoleSchema,
  email: z.string().email(),
  iat: z.number().optional(),
  exp: z.number().optional(),
});
export type JwtPayload = z.infer<typeof JwtPayloadSchema>;

export const LoginUserSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});
export type LoginUserInput = z.infer<typeof LoginUserSchema>;

export const AuthUserResponseSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  role: UserRoleSchema,
  reliabilityScore: z.number().int().min(0).max(100),
});
export type AuthUserResponse = z.infer<typeof AuthUserResponseSchema>;
