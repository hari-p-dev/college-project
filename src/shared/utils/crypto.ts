import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { BCRYPT_ROUNDS } from '../constants';

export const hashPassword = (password: string) => bcrypt.hash(password, BCRYPT_ROUNDS);

export const comparePassword = (password: string, hash: string) => bcrypt.compare(password, hash);

export const signToken = (payload: object) =>
  jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] });
