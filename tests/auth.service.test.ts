import { authService } from '../src/services/auth.service';
import { RefreshToken } from '../src/models/RefreshToken';
import * as httpClient from '../src/utils/httpClient';
import * as hashUtils from '../src/utils/hash';
import * as rabbitmq from '../src/config/rabbitmq';

// Mock all external dependencies
jest.mock('../src/models/RefreshToken');
jest.mock('../src/utils/httpClient');
jest.mock('../src/utils/hash');
jest.mock('../src/config/rabbitmq');

describe('AuthService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('register', () => {
    it('should register a user and return tokens when valid data is provided', async () => {
      const email = 'test@example.com';
      const password = 'Password123';
      const mockUser = { id: 'user123', email, role: 'user' };

      (hashUtils.hashPassword as jest.Mock).mockResolvedValue('hashed_pass');
      (httpClient.createUserOnUserService as jest.Mock).mockResolvedValue(mockUser);
      (hashUtils.hashToken as jest.Mock).mockResolvedValue('hashed_refresh');
      (RefreshToken.create as jest.Mock).mockResolvedValue({});

      const result = await authService.register(email, password);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(httpClient.createUserOnUserService).toHaveBeenCalledWith(email, 'hashed_pass', 'user');
      expect(rabbitmq.publishEvent).toHaveBeenCalledWith('user.registered', expect.any(Object));
    });

    it('should throw ConflictError when email already exists', async () => {
      const email = 'test@example.com';
      const password = 'Password123';

      (hashUtils.hashPassword as jest.Mock).mockResolvedValue('hashed_pass');
      (httpClient.createUserOnUserService as jest.Mock).mockRejectedValue({
        response: { status: 409 }
      });

      await expect(authService.register(email, password)).rejects.toThrow('Email already exists');
    });
  });

  describe('login', () => {
    it('should return tokens when credentials are correct', async () => {
      const email = 'test@example.com';
      const password = 'Password123';
      const mockUser = { id: 'user123', email, role: 'user', password: 'hashed_pass' };

      (httpClient.getUserByEmailFromUserService as jest.Mock).mockResolvedValue(mockUser);
      (hashUtils.comparePassword as jest.Mock).mockResolvedValue(true);
      (hashUtils.hashToken as jest.Mock).mockResolvedValue('hashed_refresh');

      const result = await authService.login(email, password);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(rabbitmq.publishEvent).toHaveBeenCalledWith('user.logged_in', expect.any(Object));
    });

    it('should throw UnauthorizedError when password does not match', async () => {
      const email = 'test@example.com';
      const password = 'WrongPassword';
      const mockUser = { id: 'user123', email, role: 'user', password: 'hashed_pass' };

      (httpClient.getUserByEmailFromUserService as jest.Mock).mockResolvedValue(mockUser);
      (hashUtils.comparePassword as jest.Mock).mockResolvedValue(false);

      await expect(authService.login(email, password)).rejects.toThrow('Invalid credentials');
    });
  });
});
