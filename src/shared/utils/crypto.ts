import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { env } from '../config/env';
import { BCRYPT_ROUNDS } from '../constants';

export const hashPassword = (password: string) => bcrypt.hash(password, BCRYPT_ROUNDS);

export const comparePassword = (password: string, hash: string) => bcrypt.compare(password, hash);

export const signToken = (payload: object, expiresIn?: string) =>
  jwt.sign(payload, env.JWT_SECRET, { expiresIn: expiresIn || env.JWT_EXPIRES_IN } as any);

export const generateOtp = (): string => {
  return crypto.randomInt(100000, 999999).toString();
};

export const generateTempPassword = (length = 12) => {
  const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const numbers = '0123456789';
  const special = '!@#$%^&*';
  const all = letters + numbers + special;

  // Ensure at least one of each type
  let password = '';
  password += letters[crypto.randomInt(letters.length)];
  password += letters[crypto.randomInt(26, letters.length)]; // uppercase
  password += numbers[crypto.randomInt(numbers.length)];
  password += special[crypto.randomInt(special.length)];

  for (let i = password.length; i < length; i++) {
    password += all[crypto.randomInt(all.length)];
  }

  // Fisher-Yates shuffle (unbiased)
  const arr = password.split('');
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.join('');
};
