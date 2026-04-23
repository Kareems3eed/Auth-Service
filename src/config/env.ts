import dotenv from 'dotenv';

dotenv.config();

/**
 * @description Environment variables configuration and validation
 * ! Alert: This service will exit if required secrets are missing
 */
export const env = {
  PORT: process.env.PORT || '3001',
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/auth-service',
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET!,
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET!,
  ACCESS_TOKEN_EXPIRY: process.env.ACCESS_TOKEN_EXPIRY || '15m',
  REFRESH_TOKEN_EXPIRY: process.env.REFRESH_TOKEN_EXPIRY || '7d',
  USER_SERVICE_URL: process.env.USER_SERVICE_URL || 'http://localhost:3002',
  RABBITMQ_URL: process.env.RABBITMQ_URL || 'amqp://localhost:5672',
  INTERNAL_SECRET: process.env.INTERNAL_SECRET!,
};

// Validate required secrets on startup
const required = ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'INTERNAL_SECRET'];

for (const key of required) {
  if (!process.env[key]) {
    console.error(`❌ Missing required environment variable: ${key}`);
    process.exit(1);
  }
}
