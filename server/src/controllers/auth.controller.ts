import { Request, Response, NextFunction } from 'express';
import * as authService from '../services/auth.service';
import { AppError } from '../utils/AppError';
import * as userModel from '../models/user.model';
import { ApiResponse, User } from '@inventory/shared';

const REFRESH_TOKEN_COOKIE = 'refreshToken';
const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_TOKEN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: COOKIE_MAX_AGE_MS,
  });
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password } = req.body as { email: string; password: string };
    const { accessToken, refreshToken, user } = await authService.login(email, password);

    setRefreshCookie(res, refreshToken);

    const response: ApiResponse<{ accessToken: string; user: User }> = {
      success: true,
      data: { accessToken, user },
      message: 'Login successful',
    };
    res.status(200).json(response);
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const rawRefreshToken: string | undefined = req.cookies[REFRESH_TOKEN_COOKIE];
    if (!rawRefreshToken) {
      return next(new AppError(401, 'No refresh token provided'));
    }

    const accessToken = await authService.refreshAccessToken(rawRefreshToken);

    const response: ApiResponse<{ accessToken: string }> = {
      success: true,
      data: { accessToken },
    };
    res.status(200).json(response);
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const rawRefreshToken: string | undefined = req.cookies[REFRESH_TOKEN_COOKIE];
    if (rawRefreshToken) {
      await authService.logout(rawRefreshToken);
    }

    res.clearCookie(REFRESH_TOKEN_COOKIE, { httpOnly: true, sameSite: 'strict' });

    const response: ApiResponse<null> = { success: true, message: 'Logged out successfully' };
    res.status(200).json(response);
  } catch (err) {
    next(err);
  }
}

export async function me(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      return next(new AppError(401, 'Not authenticated'));
    }

    const user = await userModel.findById(req.user.userId);
    if (!user) {
      return next(new AppError(404, 'User not found'));
    }

    const response: ApiResponse<User> = { success: true, data: user };
    res.status(200).json(response);
  } catch (err) {
    next(err);
  }
}
