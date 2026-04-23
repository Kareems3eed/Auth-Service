import { 
  createUserOnUserService, 
  getUserByEmailFromUserService, 
  getUserByIdFromUserService 
} from '../utils/httpClient';
import { 
  hashPassword, 
  comparePassword, 
  hashToken, 
  compareToken 
} from '../utils/hash';
import { 
  signAccessToken, 
  signRefreshToken 
} from '../utils/jwt';
import { RefreshToken } from '../models/RefreshToken';
import { 
  ConflictError, 
  UnauthorizedError, 
  ServiceUnavailableError 
} from '../middlewares/errorHandler';
import { publishEvent } from '../config/rabbitmq';
import { env } from '../config/env';

/**
 * @description Authentication business logic service
 */
export class AuthService {
  /**
   * @description Registers a new user
   */
  async register(email: string, password: string): Promise<{ accessToken: string; refreshToken: string }> {
    const passwordHash = await hashPassword(password);

    let user;
    try {
      user = await createUserOnUserService(email, passwordHash, 'user');
    } catch (error: any) {
      if (error.response?.status === 409) throw new ConflictError('Email already exists');
      throw new ServiceUnavailableError('User Service unreachable or error');
    }

    const accessToken = signAccessToken({ sub: user.id, email, role: user.role });
    const rawRefreshToken = signRefreshToken();
    const hashedRefreshToken = await hashToken(rawRefreshToken);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await RefreshToken.create({
      userId: user.id,
      token: hashedRefreshToken,
      expiresAt,
    });

    // Publish event (non-blocking)
    publishEvent('user.registered', { 
      userId: user.id, 
      email, 
      role: user.role, 
      timestamp: new Date().toISOString() 
    });

    return { accessToken, refreshToken: rawRefreshToken };
  }

  /**
   * @description Authenticates a user
   */
  async login(email: string, password: string): Promise<{ accessToken: string; refreshToken: string }> {
    let user;
    try {
      user = await getUserByEmailFromUserService(email);
    } catch (error: any) {
      if (error.response?.status === 404) throw new UnauthorizedError('Invalid credentials');
      throw new ServiceUnavailableError('User Service unreachable');
    }

    const isMatch = await comparePassword(password, user.password);
    if (!isMatch) throw new UnauthorizedError('Invalid credentials');

    const accessToken = signAccessToken({ sub: user.id, email, role: user.role });
    const rawRefreshToken = signRefreshToken();
    const hashedRefreshToken = await hashToken(rawRefreshToken);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await RefreshToken.create({
      userId: user.id,
      token: hashedRefreshToken,
      expiresAt,
    });

    // Publish event (non-blocking)
    publishEvent('user.logged_in', { 
      userId: user.id, 
      timestamp: new Date().toISOString() 
    });

    return { accessToken, refreshToken: rawRefreshToken };
  }

  /**
   * @description Refreshes tokens using a valid refresh token
   */
  async refresh(token: string): Promise<{ accessToken: string; refreshToken: string }> {
    // We don't have userId in the request, so we must find all tokens and compare
    // This is because the token is opaque and hashed in DB.
    const tokens = await RefreshToken.find({ expiresAt: { $gt: new Date() } });
    
    let matchedTokenDoc = null;
    for (const doc of tokens) {
      const isMatch = await compareToken(token, doc.token);
      if (isMatch) {
        matchedTokenDoc = doc;
        break;
      }
    }

    if (!matchedTokenDoc) throw new UnauthorizedError('Invalid or expired refresh token');

    // Rotation: Delete the old token
    await RefreshToken.deleteOne({ _id: matchedTokenDoc._id });

    // Get fresh user data from User Service
    let user;
    try {
      user = await getUserByIdFromUserService(matchedTokenDoc.userId);
    } catch (error) {
      throw new ServiceUnavailableError('User Service unreachable');
    }

    const accessToken = signAccessToken({ sub: user.id, email: user.email, role: user.role });
    const rawRefreshToken = signRefreshToken();
    const hashedRefreshToken = await hashToken(rawRefreshToken);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await RefreshToken.create({
      userId: user.id,
      token: hashedRefreshToken,
      expiresAt,
    });

    return { accessToken, refreshToken: rawRefreshToken };
  }

  /**
   * @description Logs out a user by invalidating the refresh token
   */
  async logout(token: string): Promise<void> {
    const tokens = await RefreshToken.find();
    
    let matchedTokenDoc = null;
    for (const doc of tokens) {
      const isMatch = await compareToken(token, doc.token);
      if (isMatch) {
        matchedTokenDoc = doc;
        break;
      }
    }

    if (!matchedTokenDoc) throw new UnauthorizedError('Token not found');

    await RefreshToken.deleteOne({ _id: matchedTokenDoc._id });
  }
}

export const authService = new AuthService();
