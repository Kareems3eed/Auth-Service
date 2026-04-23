"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const auth_service_1 = require("../src/services/auth.service");
const RefreshToken_1 = require("../src/models/RefreshToken");
const httpClient = __importStar(require("../src/utils/httpClient"));
const hashUtils = __importStar(require("../src/utils/hash"));
const rabbitmq = __importStar(require("../src/config/rabbitmq"));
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
            hashUtils.hashPassword.mockResolvedValue('hashed_pass');
            httpClient.createUserOnUserService.mockResolvedValue(mockUser);
            hashUtils.hashToken.mockResolvedValue('hashed_refresh');
            RefreshToken_1.RefreshToken.create.mockResolvedValue({});
            const result = await auth_service_1.authService.register(email, password);
            expect(result).toHaveProperty('accessToken');
            expect(result).toHaveProperty('refreshToken');
            expect(httpClient.createUserOnUserService).toHaveBeenCalledWith(email, 'hashed_pass', 'user');
            expect(rabbitmq.publishEvent).toHaveBeenCalledWith('user.registered', expect.any(Object));
        });
        it('should throw ConflictError when email already exists', async () => {
            const email = 'test@example.com';
            const password = 'Password123';
            hashUtils.hashPassword.mockResolvedValue('hashed_pass');
            httpClient.createUserOnUserService.mockRejectedValue({
                response: { status: 409 }
            });
            await expect(auth_service_1.authService.register(email, password)).rejects.toThrow('Email already exists');
        });
    });
    describe('login', () => {
        it('should return tokens when credentials are correct', async () => {
            const email = 'test@example.com';
            const password = 'Password123';
            const mockUser = { id: 'user123', email, role: 'user', passwordHash: 'hashed_pass' };
            httpClient.getUserByEmailFromUserService.mockResolvedValue(mockUser);
            hashUtils.comparePassword.mockResolvedValue(true);
            hashUtils.hashToken.mockResolvedValue('hashed_refresh');
            const result = await auth_service_1.authService.login(email, password);
            expect(result).toHaveProperty('accessToken');
            expect(result).toHaveProperty('refreshToken');
            expect(rabbitmq.publishEvent).toHaveBeenCalledWith('user.logged_in', expect.any(Object));
        });
        it('should throw UnauthorizedError when password does not match', async () => {
            const email = 'test@example.com';
            const password = 'WrongPassword';
            const mockUser = { id: 'user123', email, role: 'user', passwordHash: 'hashed_pass' };
            httpClient.getUserByEmailFromUserService.mockResolvedValue(mockUser);
            hashUtils.comparePassword.mockResolvedValue(false);
            await expect(auth_service_1.authService.login(email, password)).rejects.toThrow('Invalid credentials');
        });
    });
});
//# sourceMappingURL=auth.service.test.js.map