"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const jwt_1 = require("../../src/utils/jwt");
describe('JWT Utils', () => {
    const mockPayload = { sub: 'user123', email: 'test@example.com', role: 'user' };
    it('should sign and verify access token correctly', () => {
        const token = (0, jwt_1.signAccessToken)(mockPayload);
        const decoded = (0, jwt_1.verifyAccessToken)(token);
        expect(decoded.sub).toBe(mockPayload.sub);
        expect(decoded.email).toBe(mockPayload.email);
    });
    it('should generate a random opaque refresh token', () => {
        const token1 = (0, jwt_1.signRefreshToken)();
        const token2 = (0, jwt_1.signRefreshToken)();
        expect(token1).toHaveLength(128); // 64 bytes in hex
        expect(token1).not.toBe(token2);
    });
    it('should throw error for invalid token', () => {
        expect(() => (0, jwt_1.verifyAccessToken)('invalid-token')).toThrow();
    });
});
//# sourceMappingURL=jwt.test.js.map