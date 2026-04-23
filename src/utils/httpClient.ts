import axios from 'axios';
import { env } from '../config/env';

const httpClient = axios.create({
  baseURL: env.USER_SERVICE_URL,
  headers: {
    'Content-Type': 'application/json',
    'x-internal-secret': env.INTERNAL_SECRET,
  },
});

/**
 * @description Creates a new user in the User Service
 */
export const createUserOnUserService = async (email: string, password: string, role: string) => {
  const response = await httpClient.post('/api/users/internal', {
    email,
    password,
    role,
  });
  return response.data;
};

/**
 * @description Fetches a user by email from the User Service
 */
export const getUserByEmailFromUserService = async (email: string) => {
  const response = await httpClient.get(`/api/users/internal/by-email?email=${email}`);
  return response.data;
};

/**
 * @description Fetches a user by ID from the User Service
 */
export const getUserByIdFromUserService = async (userId: string) => {
  const response = await httpClient.get(`/api/users/internal/${userId}`);
  return response.data;
};
