import { signAccessToken, signRefreshToken, verifyAccessToken } from '../../src/utils/jwt';
import jwt from 'jsonwebtoken';

describe('JWT Utils', () => {
  const mockPayload = { sub: 'user123', email: 'test@example.com', role: 'user' };

  it('should sign and verify access token correctly', () => {
    const token = signAccessToken(mockPayload);
    const decoded = verifyAccessToken(token);
    expect(decoded.sub).toBe(mockPayload.sub);
    expect(decoded.email).toBe(mockPayload.email);
  });

  it('should generate a random opaque refresh token', () => {
    const token1 = signRefreshToken();
    const token2 = signRefreshToken();
    expect(token1).toHaveLength(128); // 64 bytes in hex
    expect(token1).not.toBe(token2);
  });

  it('should throw error for invalid token', () => {
    expect(() => verifyAccessToken('invalid-token')).toThrow();
  });
});
