import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { BCRYPT_ROUNDS } from '../constants';

export const hashPassword = (password: string) => bcrypt.hash(password, BCRYPT_ROUNDS);

export const comparePassword = (password: string, hash: string) => bcrypt.compare(password, hash);

export const signToken = (payload: object, expiresIn?: string) =>
  jwt.sign(payload, env.JWT_SECRET, { expiresIn: expiresIn || env.JWT_EXPIRES_IN } as any);

export const generateTempPassword = (length = 8) => {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
};
