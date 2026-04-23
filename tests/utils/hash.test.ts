import { hashPassword, comparePassword, hashToken, compareToken } from '../../src/utils/hash';

describe('Hash Utils', () => {
  it('should hash and compare passwords correctly', async () => {
    const password = 'mySecretPassword';
    const hash = await hashPassword(password);
    expect(hash).not.toBe(password);
    
    const isMatch = await comparePassword(password, hash);
    expect(isMatch).toBe(true);

    const isNotMatch = await comparePassword('wrongPassword', hash);
    expect(isNotMatch).toBe(false);
  });

  it('should hash and compare tokens correctly', async () => {
    const token = 'random-token-string';
    const hash = await hashToken(token);
    expect(hash).not.toBe(token);

    const isMatch = await compareToken(token, hash);
    expect(isMatch).toBe(true);
  });
});
