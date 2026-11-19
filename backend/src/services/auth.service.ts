import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { prisma } from '../db/prisma.ts';
import { config } from '../config.ts';
import { AppError } from '../middlewares/error.middleware.ts';
import type { RegisterUserInput, LoginUserInput, AuthUserResponse } from '../shared/contracts/auth.contract.ts';

export class AuthService {
  static async register(input: RegisterUserInput): Promise<{
    user: AuthUserResponse;
    accessToken: string;
    refreshToken: string;
  }> {
    const existing = await prisma.user.findUnique({
      where: { email: input.email.toLowerCase() },
    });

    if (existing) {
      throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'Email is already registered');
    }

    const passwordHash = await argon2.hash(input.password);

    // Strict security guardrail: Public registration always assigns CUSTOMER role
    const newUser = await prisma.user.create({
      data: {
        email: input.email.toLowerCase(),
        passwordHash,
        role: Role.CUSTOMER,
        reliabilityScore: 100,
      },
    });

    const tokens = this.generateTokens(newUser.id, newUser.email, newUser.role);

    return {
      user: {
        id: newUser.id,
        email: newUser.email,
        role: newUser.role,
        reliabilityScore: newUser.reliabilityScore,
      },
      ...tokens,
    };
  }

  static async login(input: LoginUserInput): Promise<{
    user: AuthUserResponse;
    accessToken: string;
    refreshToken: string;
  }> {
    const user = await prisma.user.findUnique({
      where: { email: input.email.toLowerCase() },
    });

    if (!user) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const isValid = await argon2.verify(user.passwordHash, input.password);
    if (!isValid) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const tokens = this.generateTokens(user.id, user.email, user.role);

    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        reliabilityScore: user.reliabilityScore,
      },
      ...tokens,
    };
  }

  static async getProfile(userId: string): Promise<AuthUserResponse> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    }

    return {
      id: user.id,
      email: user.email,
      role: user.role,
      reliabilityScore: user.reliabilityScore,
    };
  }

  static generateTokens(userId: string, email: string, role: Role) {
    const basePayload = { id: userId, sub: userId, email, role };
    const accessToken = jwt.sign({ ...basePayload, type: 'access' }, config.jwtSecret, {
      algorithm: 'HS256',
      expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
    });
    const refreshToken = jwt.sign({ ...basePayload, type: 'refresh' }, config.jwtSecret, {
      algorithm: 'HS256',
      expiresIn: config.jwtRefreshExpiresIn as jwt.SignOptions['expiresIn'],
    });
    return { accessToken, refreshToken };
  }
}
