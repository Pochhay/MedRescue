import { Router } from 'express';
import { AuthService } from '../services/auth.service.ts';
import { validateBody } from '../middlewares/validate.middleware.ts';
import { requireAuth } from '../middlewares/auth.middleware.ts';
import { createRateLimiter } from '../middlewares/rateLimit.middleware.ts';
import { RegisterUserSchema, LoginUserSchema } from '../shared/contracts/auth.contract.ts';

export const authRouter = Router();

const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 40,
  keyPrefix: 'auth',
});

authRouter.post('/register', authRateLimiter, validateBody(RegisterUserSchema), async (req, res, next) => {
  try {
    const result = await AuthService.register(req.body);
    // Set HTTP-only secure cookie for refresh token
    res.cookie('refreshToken', result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(201).json({
      success: true,
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', authRateLimiter, validateBody(LoginUserSchema), async (req, res, next) => {
  try {
    const result = await AuthService.login(req.body);
    res.cookie('refreshToken', result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.status(200).json({
      success: true,
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await AuthService.getProfile(req.user!.id);
    res.status(200).json({
      success: true,
      data: { user },
    });
  } catch (err) {
    next(err);
  }
});
