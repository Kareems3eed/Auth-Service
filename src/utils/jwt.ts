import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { env } from '../config/env';

interface IAccessTokenPayload {
  sub: string;
  email: string;
  role: string;
}

/**
 * @description Signs a JWT access token
 * @param {IAccessTokenPayload} payload - User identification data
 * @returns {string} Signed JWT
 */
export const signAccessToken = (payload: IAccessTokenPayload): string => {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET as string, {
    expiresIn: env.ACCESS_TOKEN_EXPIRY as any, // Cast to any to avoid overload confusion
  });
};

/**
 * @description Generates a cryptographically random opaque refresh token
 * @returns {string} Hex string token
 */
export const signRefreshToken = (): string => {
  return crypto.randomBytes(64).toString('hex');
};

/**
 * @description Verifies a JWT access token
 * @param {string} token - The JWT to verify
 * @returns {IAccessTokenPayload} Decoded payload
 * ! Alert: Throws if verification fails
 */
export const verifyAccessToken = (token: string): IAccessTokenPayload => {
  return jwt.verify(token, env.JWT_ACCESS_SECRET as string) as IAccessTokenPayload;
};
