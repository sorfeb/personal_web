import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { publicName, publicPicture } from '../server/config/publicProfile';
import { db } from '../utils/db';
import { env } from '../env';

/** Sign-in only proves who someone is; the site never calls GitHub for them. */
const withoutTokens = { accessToken: null, refreshToken: null, idToken: null };

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL ?? 'http://localhost:3000',
  // The origin of `baseURL` is always trusted as well.
  trustedOrigins:
    process.env.NODE_ENV === 'production'
      ? ['https://sorosfebria.co', 'https://www.sorosfebria.co']
      : ['http://localhost:3000'],
  database: prismaAdapter(db, { provider: 'postgresql' }),
  socialProviders: {
    github: {
      clientId: env.GITHUB_CLIENT_ID,
      clientSecret: env.GITHUB_CLIENT_SECRET,
    },
  },
  plugins: [nextCookies()],
  user: {
    additionalFields: {
      // `input: false`: only the server sets these, never the auth API.
      gamerscore: { type: 'number', defaultValue: 0, input: false },
      avatar: { type: 'string', defaultValue: 'guest_gamerpic.svg', input: false },
    },
  },
  // Keep only what the site uses: what is not stored cannot leak.
  databaseHooks: {
    user: {
      create: {
        before: async (user) => ({
          data: { ...user, name: publicName(user.name), image: publicPicture(user.image) },
        }),
      },
      update: {
        before: async (user) => ({
          data: {
            ...user,
            ...(user.name !== undefined && { name: publicName(user.name) }),
            ...(user.image !== undefined && { image: publicPicture(user.image) }),
          },
        }),
      },
    },
    account: {
      create: { before: async (account) => ({ data: { ...account, ...withoutTokens } }) },
      update: { before: async (account) => ({ data: { ...account, ...withoutTokens } }) },
    },
    session: {
      create: {
        before: async (session) => ({ data: { ...session, ipAddress: null, userAgent: null } }),
      },
    },
  },
});
