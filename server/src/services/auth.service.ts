import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';
import * as userModel from '../models/user.model';
import * as refreshTokenModel from '../models/refreshToken.model';
import { User } from '@inventory/shared';
import { JwtPayload } from '../middleware/auth';

const ACCESS_TOKEN_EXPIRY = env.ACCESS_TOKEN_EXPIRY as string;
const REFRESH_TOKEN_EXPIRY_DAYS = 7;

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function generateAccessToken(user: User): string {
  const payload: JwtPayload = {
    userId: user.id,
    roleId: user.roleId,
    roleName: user.roleName,
  };
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRY } as jwt.SignOptions);
}

export interface LoginResult {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export async function login(email: string, password: string): Promise<LoginResult> {
  const dbUser = await userModel.findByEmail(email);
  if (!dbUser) {
    throw new AppError(401, 'Invalid email or password');
  }

  if (!dbUser.isActive) {
    throw new AppError(403, 'Account is deactivated');
  }

  const isMatch = await bcrypt.compare(password, dbUser.passwordHash);
  if (!isMatch) {
    throw new AppError(401, 'Invalid email or password');
  }

  await userModel.updateLastLogin(dbUser.id);

  const accessToken = generateAccessToken(dbUser);

  // Generate a random refresh token and store its hash
  const rawRefreshToken = crypto.randomUUID();
  const tokenHash = hashToken(rawRefreshToken);
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_EXPIRY_DAYS);

  await refreshTokenModel.createRefreshToken(dbUser.id, tokenHash, expiresAt);

  // Strip password hash before returning
  const { passwordHash: _ph, ...user } = dbUser;

  return { accessToken, refreshToken: rawRefreshToken, user };
}

export async function refreshAccessToken(rawRefreshToken: string): Promise<string> {
  const tokenHash = hashToken(rawRefreshToken);
  const record = await refreshTokenModel.findValidToken(tokenHash);

  if (!record) {
    throw new AppError(401, 'Invalid or expired refresh token');
  }

  const user = await userModel.findById(record.userId);
  if (!user) {
    throw new AppError(401, 'User not found');
  }

  if (!user.isActive) {
    throw new AppError(403, 'Account is deactivated');
  }

  return generateAccessToken(user);
}

export async function logout(rawRefreshToken: string): Promise<void> {
  const tokenHash = hashToken(rawRefreshToken);
  await refreshTokenModel.revokeToken(tokenHash);
}
