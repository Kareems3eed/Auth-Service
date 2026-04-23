"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const hash_1 = require("../../src/utils/hash");
describe('Hash Utils', () => {
    it('should hash and compare passwords correctly', async () => {
        const password = 'mySecretPassword';
        const hash = await (0, hash_1.hashPassword)(password);
        expect(hash).not.toBe(password);
        const isMatch = await (0, hash_1.comparePassword)(password, hash);
        expect(isMatch).toBe(true);
        const isNotMatch = await (0, hash_1.comparePassword)('wrongPassword', hash);
        expect(isNotMatch).toBe(false);
    });
    it('should hash and compare tokens correctly', async () => {
        const token = 'random-token-string';
        const hash = await (0, hash_1.hashToken)(token);
        expect(hash).not.toBe(token);
        const isMatch = await (0, hash_1.compareToken)(token, hash);
        expect(isMatch).toBe(true);
    });
});
//# sourceMappingURL=hash.test.js.map