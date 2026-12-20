import 'dotenv/config';
import { betterAuth } from 'better-auth';
import { bearer } from 'better-auth/plugins';
import bcrypt from 'bcryptjs';
import { sqlite } from './db.js';
const secret = process.env.BETTER_AUTH_SECRET;
if (!secret || secret.length < 32) throw new Error('BETTER_AUTH_SECRET ausente. Execute: npm run preparar');
export const auth = betterAuth({
  database: sqlite,
  plugins: [bearer()],
  secret,
  baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:4000',
  trustedOrigins: [process.env.CLIENT_ORIGIN || 'http://localhost:3000'],
  emailAndPassword: {
    enabled: true, minPasswordLength: 8,
    password: {
      hash: async (password) => bcrypt.hash(password, 12),
      verify: async ({ hash, password }) => bcrypt.compare(password, hash),
    },
  },
});
