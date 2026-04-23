import bcrypt from 'bcrypt';

/**
 * @description Hashes a password using bcrypt (12 rounds)
 * @param {string} plain - Plain text password
 * @returns {Promise<string>} Hashed password
 */
export const hashPassword = async (plain: string): Promise<string> => {
  return bcrypt.hash(plain, 12);
};

/**
 * @description Compares a plain password with its hash
 * @param {string} plain - Plain text password
 * @param {string} hash - Hashed password
 * @returns {Promise<boolean>} True if match
 */
export const comparePassword = async (plain: string, hash: string): Promise<boolean> => {
  return bcrypt.compare(plain, hash);
};

/**
 * @description Hashes an opaque token (10 rounds)
 * @param {string} token - Plain text token
 * @returns {Promise<string>} Hashed token
 */
export const hashToken = async (token: string): Promise<string> => {
  return bcrypt.hash(token, 10);
};

/**
 * @description Compares a plain token with its hash
 * @param {string} plain - Plain text token
 * @param {string} hash - Hashed token
 * @returns {Promise<boolean>} True if match
 */
export const compareToken = async (plain: string, hash: string): Promise<boolean> => {
  return bcrypt.compare(plain, hash);
};
