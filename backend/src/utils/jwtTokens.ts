import jwt, { type SignOptions } from 'jsonwebtoken';
import { getJwtSecret } from '../config/secrets';

export function getRefreshSecret(): string {
  return process.env.JWT_REFRESH_SECRET || getJwtSecret();
}

export function getAccessExpiresIn(): string {
  return process.env.JWT_ACCESS_EXPIRES || '15m';
}

export function getRefreshExpiresIn(): string {
  return process.env.JWT_REFRESH_EXPIRES || '7d';
}

export interface AccessPayload {
  userId: string;
  role: string;
  typ: 'access';
  v: number;
}

export interface RefreshPayload {
  userId: string;
  role: string;
  typ: 'refresh';
  v: number;
}

export function signAccessToken(userId: string, role: string, tokenVersion: number): string {
  const payload: Omit<AccessPayload, 'typ'> & { typ: 'access' } = {
    userId,
    role,
    typ: 'access',
    v: tokenVersion,
  };
  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: getAccessExpiresIn(),
  } as SignOptions);
}

export function signRefreshToken(userId: string, role: string, tokenVersion: number): string {
  const payload: Omit<RefreshPayload, 'typ'> & { typ: 'refresh' } = {
    userId,
    role,
    typ: 'refresh',
    v: tokenVersion,
  };
  return jwt.sign(payload, getRefreshSecret(), {
    expiresIn: getRefreshExpiresIn(),
  } as SignOptions);
}

export function verifyAccessToken(token: string): AccessPayload {
  const decoded = jwt.verify(token, getJwtSecret()) as AccessPayload;
  if (decoded.typ !== 'access') throw new Error('INVALID_TOKEN_TYPE');
  return decoded;
}

export function verifyRefreshToken(token: string): RefreshPayload {
  const decoded = jwt.verify(token, getRefreshSecret()) as RefreshPayload;
  if (decoded.typ !== 'refresh') throw new Error('INVALID_TOKEN_TYPE');
  return decoded;
}
